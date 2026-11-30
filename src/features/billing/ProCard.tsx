// Carte « Believe Pro » de la page Profil : état de l'abonnement, souscription, gestion (résiliation en 3 clics), restauration.
import { useState } from 'react'
import { getSupabase } from '../../infra/supabase'
import type { Account } from '../auth/useAccount'
import type { PaywallContext } from './plans'
import { purchaseProvider } from './purchases'
import type { Entitlement } from './useEntitlement'

const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function ProCard({ account, ent, openPaywall }: { account: Account; ent: Entitlement; openPaywall: (c: PaywallContext) => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null)
  if (!account.available || !account.session) return null
  const manage = async () => {
    setBusy(true); setMsg(null)
    const p = await purchaseProvider(getSupabase(), account.session?.user.id ?? null)
    const url = p ? await p.manageUrl() : null
    setBusy(false)
    if (url) location.assign(url)
    else setMsg('Si votre abonnement a été pris sur l’App Store ou Google Play, gérez-le depuis les réglages de votre téléphone.')
  }
  const trial = !!ent.trialEndsAt && Date.parse(ent.trialEndsAt) > Date.now() && ent.tier === 'free'
  return (
    <div className="card" aria-busy={ent.status === 'loading'}>
      <h2>Believe Pro</h2>
      {ent.status === 'loading' && <p className="mut">Chargement…</p>}
      {ent.status === 'offline' && <p className="mut">Hors ligne : l’état de votre abonnement s’affichera au retour du réseau.</p>}
      {ent.status === 'error' && <p className="mut">L’état de votre abonnement n’a pas pu être lu. Réessayez dans un instant.</p>}
      {ent.status === 'ready' && (
        <p>{ent.tier === 'founder' ? 'Membre fondateur : Believe Pro à vie.' : ent.tier === 'pro' ? 'Believe Pro est actif.' : trial ? 'Essai Believe Pro jusqu’au ' + dateFr(ent.trialEndsAt ?? '') + '.' : 'Offre gratuite.'}</p>
      )}
      <div className="row">
        {ent.status === 'ready' && !ent.isPro && <button className="btn" onClick={() => openPaywall('general')}>Découvrir Believe Pro</button>}
        {ent.tier === 'pro' && <button className="btn alt" disabled={busy} onClick={() => void manage()}>{busy ? 'Ouverture…' : 'Gérer mon abonnement'}</button>}
        <button className="btn alt" disabled={busy} onClick={() => openPaywall('general')}>Restaurer mes achats</button>
      </div>
      {msg && <p className="mut" role="status">{msg}</p>}
    </div>
  )
}
