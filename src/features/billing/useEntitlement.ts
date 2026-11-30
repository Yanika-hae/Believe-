// Niveau d'accès (Gratuit / Pro / essai de parrainage) lu sur le serveur : c'est lui qui fait foi, jamais une valeur locale.
import { useCallback, useEffect, useState } from 'react'
import { getSupabase } from '../../infra/supabase'
import { getCloudProfile } from '../auth/profile'
import type { Account } from '../auth/useAccount'

export interface Entitlement {
  status: 'loading' | 'ready' | 'offline' | 'error' | 'signed_out'
  isPro: boolean
  tier: 'free' | 'pro' | 'founder'
  trialEndsAt: string | null
  refresh: () => Promise<boolean>
}

/** Règle identique à public.has_pro_access() (sans l'expiration, vérifiée par le serveur à chaque usage). */
export const proFrom = (tier: 'free' | 'pro' | 'founder', trialEndsAt: string | null, now = Date.now()): boolean =>
  tier !== 'free' || (!!trialEndsAt && Date.parse(trialEndsAt) > now)

export function useEntitlement(account: Account | undefined): Entitlement {
  const uid = account?.session?.user.id ?? null
  const [st, setSt] = useState<Omit<Entitlement, 'refresh'>>({ status: uid ? 'loading' : 'signed_out', isPro: false, tier: 'free', trialEndsAt: null })

  const refresh = useCallback(async (): Promise<boolean> => {
    const sb = getSupabase()
    if (!sb || !uid) { setSt({ status: 'signed_out', isPro: false, tier: 'free', trialEndsAt: null }); return false }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { setSt(s => ({ ...s, status: 'offline' })); return false }
    const p = await getCloudProfile(sb, uid)
    if (!p) { setSt(s => ({ ...s, status: 'error' })); return false }
    const isPro = proFrom(p.subscription_tier, p.pro_trial_ends_at)
    setSt({ status: 'ready', isPro, tier: p.subscription_tier, trialEndsAt: p.pro_trial_ends_at })
    return isPro
  }, [uid])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    // Retour de Stripe Checkout (?checkout=success) : le webhook peut arriver quelques secondes après ; on relit l'état plusieurs fois.
    if (!uid || !/[?&]checkout=success\b/.test(location.search)) return
    let n = 0, stop = false
    const tick = async () => { if (stop || n++ >= 6) return; if (!(await refresh())) setTimeout(() => void tick(), 2500) }
    void tick()
    try { history.replaceState(null, '', location.pathname + location.hash) } catch { /* adresse inchangée */ }
    return () => { stop = true }
  }, [uid, refresh])

  return { ...st, refresh }
}
