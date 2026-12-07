// Invitation reçue par lien : une feuille « Untel t'invite… » avec un seul geste, Accepter. S'ouvre après l'écran d'entrée (âge et documents)
// et, pour répondre, une fois connectée. Un lien périmé ou bloqué est abandonné avec un mot gentil.
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BottomSheet } from '../../components/ui/kit'
import { lionSay } from '../../components/ui/LionMoment'
import { tr } from '../../i18n/tr'
import { getSupabase } from '../../infra/supabase'
import { AccountCard } from '../auth/AccountCard'
import type { Account } from '../auth/useAccount'
import { acceptFriendInvite, challengePreview, friendInvitePreview, joinChallenge, type ChallengePreview } from '../social/api'
import { clearInvite, pendingInvites } from './invites'

type Item = { kind: 'friend'; code: string; name: string } | { kind: 'challenge'; code: string; ch: ChallengePreview }

export default function InviteSheet({ account, enabled }: { account: Account; enabled: boolean }) {
  const [item, setItem] = useState<Item | null>(null), [needLogin, setNeedLogin] = useState(false)
  const uid = account.session?.user.id

  useEffect(() => {
    if (!enabled) return
    const inv = pendingInvites()
    if (!inv.friend && !inv.challenge) { setNeedLogin(false); return }
    const sb = getSupabase()
    if (!sb || account.session === undefined) return           // compte non configuré ou session en cours de lecture
    if (!uid) { setNeedLogin(account.available); return }     // il faut un compte pour répondre : le lien reste gardé
    setNeedLogin(false)
    let on = true
    void (async () => {
      try {
        if (inv.friend) {
          const name = await friendInvitePreview(sb, inv.friend)
          if (!on) return
          if (name) return setItem({ kind: 'friend', code: inv.friend, name })
          clearInvite('friend'); lionSay(tr('Cette invitation n’est plus valable.'), 'soft_encouragement', 5000)
        }
        if (inv.challenge) {
          const ch = await challengePreview(sb, inv.challenge)
          if (!on) return
          if (ch && !ch.joined) return setItem({ kind: 'challenge', code: inv.challenge, ch })
          clearInvite('challenge')
          lionSay(ch?.joined ? tr('Tu participes déjà à ce défi.') : tr('Cette invitation n’est plus valable.'), 'soft_encouragement', 5000)
        }
      } catch { /* hors ligne : le lien reste gardé, nouvel essai au prochain lancement */ }
    })()
    return () => { on = false }
  }, [enabled, uid, account.session === undefined, item === null])

  const close = (kind: 'friend' | 'challenge') => { clearInvite(kind); setItem(null) }

  if (needLogin) {
    return (
      <BottomSheet open onClose={() => setNeedLogin(false)} title={tr('Une invitation t’attend')}>
        <p>{tr('Connecte-toi pour répondre à l’invitation. Elle est gardée en attendant.')}</p>
        <AccountCard account={account} compact />
      </BottomSheet>
    )
  }
  return item ? <Respond item={item} close={close} /> : null
}

/** Réponse à l'invitation (utilise le client de requêtes : monté seulement quand une invitation est ouverte). */
function Respond({ item, close }: { item: Item; close: (k: 'friend' | 'challenge') => void }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const accept = async () => {
    const sb = getSupabase(); if (!sb) return
    setBusy(true); setErr('')
    try {
      if (item.kind === 'friend') {
        const r = await acceptFriendInvite(sb, item.code)
        lionSay(r === 'not_found' ? tr('Cette invitation n’est plus valable.') : tr('Vous êtes maintenant amies !'), r === 'not_found' ? 'soft_encouragement' : 'love', 6000)
        await qc.invalidateQueries({ queryKey: ['friends'] })
      } else {
        const id = await joinChallenge(sb, item.code)
        lionSay(id ? tr('Tu as rejoint le défi !') : tr('Code inconnu, ou défi complet.'), id ? 'dance' : 'soft_encouragement', 6000)
        await qc.invalidateQueries({ queryKey: ['challenges'] })
      }
      close(item.kind)
    } catch { setErr(tr('L’invitation n’a pas pu être acceptée. Réessaie.')) } finally { setBusy(false) }
  }

  const title = item.kind === 'friend' ? tr('Invitation') : tr('Invitation à un défi')
  return (
    <BottomSheet open onClose={() => close(item.kind)} title={title}>
      {item.kind === 'friend'
        ? <p><b>{item.name}</b> {tr('t’invite à devenir amie sur Believe.')}</p>
        : <><p><b>{item.ch.owner_name}</b> {tr('t’invite au défi')} « {item.ch.title} ».</p><p className="mut">{item.ch.type === 'quiz_5q' ? tr('Quiz à deux') : tr('Défi de 7 jours')} · {item.ch.participants} {tr('participante(s)')}</p></>}
      {err && <p className="ko" role="alert">{err}</p>}
      <div className="row">
        <button className="btn" onClick={() => void accept()} disabled={busy} aria-busy={busy}>{item.kind === 'friend' ? tr('Accepter') : tr('Rejoindre')}</button>
        <button className="btn alt" onClick={() => close(item.kind)} disabled={busy}>{tr('Refuser')}</button>
      </div>
    </BottomSheet>
  )
}
