// Communauté : « Ma lionne & Invitations ». Carte d'évolution 9:16 à partager (faite sur l'appareil) et lien d'invitation
// personnel (14 jours de Believe Pro pour vous et la personne invitée, accordés par le serveur).
import { useRef, useState } from 'react'
import { tr } from '../../i18n/tr'
import { useQuery } from '@tanstack/react-query'
import type { P } from '../../ui'
import { Flash } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { InfoButton, StateView } from '../../components/ui/kit'
import { Lion } from '../../components/ui/Lion'
import { AccountCard } from '../auth/AccountCard'
import { getCloudProfile } from '../auth/profile'
import { evolutionBlob, evolutionOf, rowsOfEvolution } from './evolution'
import { inviteLink } from './referral'

type Note = { t: string; e?: 1 } | null

async function shareOrDownload(blob: Blob, name: string, text: string): Promise<Note> {
  const file = new File([blob], name, { type: 'image/png' })
  try {
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text })
      return { t: tr('Carte remise à l’application que vous avez choisie.') }
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { t: tr('Partage annulé : rien n’a été envoyé.') }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return { t: 'Image téléchargée : « ' + name + ' », au format story (1080 × 1920).' }
}

function EvolutionCard({ S }: Pick<P, 'S'>) {
  const e = evolutionOf(S), rows = rowsOfEvolution(e)
  const box = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState<Note>(null), [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true); setNote(null)
    try { setNote(await shareOrDownload(await evolutionBlob(e, box.current?.querySelector('svg') ?? null), 'believe-mon-evolution.png', 'Je grandis avec Believe.')) }
    catch (x) { setNote({ e: 1, t: (x as Error).message === 'canvas' ? 'Ce navigateur ne sait pas dessiner l’image.' : 'Image non créée. Réessayez.' }) }
    finally { setBusy(false) }
  }
  return (
    <section className="card evo" aria-labelledby="evo-h">
      <div className="ti"><h2 id="evo-h">{tr('Ma carte d’évolution')}</h2>
        <InfoButton topic={tr('Carte d’évolution')}><p>{tr('Une image au format story, créée sur votre appareil. Elle montre uniquement votre compagne, son étape, vos points, votre série, votre taux d’habitudes de la semaine et vos badges.')}</p><p>{tr('Jamais le nom de vos habitudes, vos prières, vos notes ni vos données de santé. C’est vous qui choisissez où l’envoyer.')}</p></InfoButton>
      </div>
      <div className="evo-prev" aria-label={tr('Aperçu de la carte')}>
        <div ref={box} className="evo-lion"><Lion state="proud" size={150} stage={e.stage} decorative /></div>
        <ul className="evo-rows">{rows.map((r, i) => <li key={i} className={i === 0 ? 'evo-name' : undefined}>{r}</li>)}</ul>
      </div>
      <button className="btn" onClick={() => void go()} disabled={busy} aria-busy={busy}>{busy ? tr('Création de l’image…') : tr('Partager ma carte')}</button>
      <Flash m={note} />
    </section>
  )
}

/** Le lien n'est demandé qu'avec un compte ; sans compte, la carte propose de se connecter (aucune requête). */
function InviteCard({ account }: Pick<P, 'account'>) {
  const uid = account?.session?.user.id
  return (
    <section className="card" aria-labelledby="inv-h">
      <div className="ti"><h2 id="inv-h">{tr('Invite un proche')}</h2>
        <InfoButton topic={tr('Invitations')}><p>{tr('Partagez votre lien. Quand une personne crée son compte Believe avec ce lien (dans les 7 jours suivant son inscription), vous recevez toutes les deux 14 jours de Believe Pro.')}</p><p>{tr('Une seule invitation par nouveau compte ; jusqu’à 10 invitations récompensées par an.')}</p></InfoButton>
      </div>
      <p>{tr('14 jours de Believe Pro offerts, pour vous et pour elle.')}</p>
      {uid ? <InviteLink uid={uid} /> : account?.available ? <AccountCard account={account} /> : <p className="mut">{tr('Les invitations sont disponibles avec un compte Believe.')}</p>}
    </section>
  )
}

function InviteLink({ uid }: { uid: string }) {
  const q = useQuery({
    queryKey: ['referral', uid],
    queryFn: async () => {
      const sb = getSupabase(); if (!sb) return null
      const [p, r] = await Promise.all([getCloudProfile(sb, uid), sb.from('referrals').select('id', { count: 'exact', head: true }).eq('referrer_id', uid).eq('status', 'rewarded')])
      if (!p) throw new Error('profile')
      return { code: p.referral_code, rewarded: r.count ?? 0 }
    },
  })
  const [note, setNote] = useState<Note>(null)
  const link = q.data?.code ? inviteLink(q.data.code) : ''
  const share = async () => {
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Believe', text: 'Je t’offre 14 jours de Believe Pro : rejoins-moi !', url: link }); return }
    } catch (e) { if ((e as Error).name === 'AbortError') return }
    try { await navigator.clipboard.writeText(link); setNote({ t: tr('Lien copié.') }) } catch { setNote({ e: 1, t: tr('Copie refusée : sélectionnez le lien et copiez-le.') }) }
  }
  return (
    <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : link ? 'ready' : 'empty'} empty={tr('Votre lien d’invitation sera bientôt prêt.')} onRetry={() => void q.refetch()}>
      <p className="inv-link"><code>{link}</code></p>
      <button className="btn" onClick={() => void share()}>{tr('Envoyer mon invitation')}</button>
      {(q.data?.rewarded ?? 0) > 0 && <p className="mut">{q.data?.rewarded} invitation{(q.data?.rewarded ?? 0) > 1 ? 's' : ''} récompensée{(q.data?.rewarded ?? 0) > 1 ? 's' : ''}. Merci de faire grandir la famille Believe.</p>}
      <Flash m={note} />
    </StateView>
  )
}

export default function EvolutionPage({ S, account }: P) {
  return (
    <>
      <h1>{tr('Mon évolution & Invitations')}</h1>
      <EvolutionCard S={S} />
      <InviteCard account={account} />
    </>
  )
}
