// Après la connexion, un code de parrainage reçu par lien est envoyé une seule fois au serveur ; la lionne annonce le résultat.
import { useEffect, useRef } from 'react'
import { getSupabase } from '../../infra/supabase'
import { lionSay } from '../../components/ui/LionMoment'
import type { Account } from '../auth/useAccount'
import type { Entitlement } from '../billing/useEntitlement'
import { captureInvites } from '../invites/invites'
import { claimReferral, pendingReferral } from './referral'

const REFUSED: Record<string, string> = {
  already_referred: 'Ton invitation était déjà prise en compte.',
  not_new_account: 'Les invitations sont pour les nouveaux comptes : ton compte existait déjà.',
  self_referral: 'C’est ton propre lien d’invitation : partage-le à une proche.',
}

export function useReferral(account: Account, ent: Entitlement, enabled = true): void {
  const tried = useRef<string | null>(null)
  useEffect(() => { captureInvites() }, [])
  const uid = account.session?.user.id
  useEffect(() => {
    const sb = getSupabase(), code = pendingReferral()
    if (!enabled || !sb || !uid || !code || tried.current === uid + code) return
    tried.current = uid + code
    void claimReferral(sb, code).then(r => {
      if (r.kind === 'rewarded') { void ent.refresh(); lionSay('Bienvenue dans la famille Believe ! Toi et ta marraine avez ' + r.days + ' jours de Believe Pro offerts.', 'success_habit') }
      else if (r.kind === 'refused') lionSay(REFUSED[r.code] ?? 'Ce lien d’invitation n’est plus valable.', 'soft_encouragement')
    })
  }, [uid, enabled])
}
