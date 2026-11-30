// Session du compte en ligne (Google / Apple via Supabase Auth) et migration automatique des données locales.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSupabase } from '../../infra/supabase'
import type { State } from '../../lib'
import { hasLocalConsent, pushConsents } from './consents'
import { runOnboardingMigration, type MigrationOutcome } from './migration'
import { updateCloudProfile } from './profile'

export type Provider = 'google' | 'apple'

export interface Account {
  /** false : compte en ligne non configuré sur ce déploiement (mode 100 % local). */
  available: boolean
  /** undefined tant que la session n'est pas encore lue. */
  session: Session | null | undefined
  migration: MigrationOutcome | null
  signIn: (p: Provider) => Promise<string | null>
  signOut: () => Promise<void>
}

/** Adresse de retour après la connexion : la page courante, sans fragment (le routeur par fragment reprend ensuite). */
const redirectTo = () => location.origin + location.pathname

export function useAccount(S: Readonly<State>, locked: boolean): Account {
  const sb = getSupabase()
  const [session, setSession] = useState<Session | null | undefined>(sb ? undefined : null)
  const [migration, setMigration] = useState<MigrationOutcome | null>(null)
  const stateRef = useRef(S)
  stateRef.current = S
  const running = useRef(false)

  useEffect(() => {
    if (!sb) return
    let alive = true
    sb.auth.getSession().then(({ data }) => { if (alive) setSession(data.session) }).catch(() => { if (alive) setSession(null) })
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => { alive = false; data.subscription.unsubscribe() }
  }, [sb])

  // Dernière activité (purge des comptes inactifs depuis 3 ans) : signalée une fois par session, sans aucun contenu.
  const uidSeen = useRef<string | null>(null)
  useEffect(() => {
    const id = session?.user.id
    if (!sb || !id || uidSeen.current === id) return
    uidSeen.current = id
    void sb.rpc('touch_activity').then(() => undefined, () => undefined)
  }, [sb, session?.user.id])

  const migrate = useCallback(async () => {
    if (!sb || !session || locked || running.current) return
    running.current = true
    try {
      const s = stateRef.current
      await pushConsents(sb, session.user.id, s) // d'abord les consentements : la base n'accepte les données sensibles qu'avec eux
      if (s.ui.goal) await updateCloudProfile(sb, session.user.id, { goal: s.ui.goal })
      const out = await runOnboardingMigration(sb, session.user.id, s, { locked, includeHealth: hasLocalConsent(s, 'health_sport') })
      setMigration(out)
    } catch {
      setMigration({ kind: 'error', code: 'client' })
    } finally {
      running.current = false
    }
  }, [sb, session, locked])

  useEffect(() => { void migrate() }, [migrate])
  useEffect(() => {
    const on = () => { void migrate() } // hors ligne au moment de la connexion : nouvelle tentative au retour du réseau (sans doublon)
    addEventListener('online', on)
    return () => removeEventListener('online', on)
  }, [migrate])

  const signIn = useCallback(async (provider: Provider): Promise<string | null> => {
    if (!sb) return 'Le compte en ligne n’est pas disponible pour le moment.'
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo(), scopes: provider === 'apple' ? 'name email' : undefined } })
    return error ? 'La connexion n’a pas pu démarrer. Vérifiez votre connexion et réessayez.' : null
  }, [sb])

  const signOut = useCallback(async () => {
    if (!sb) return
    await sb.auth.signOut() // la session est retirée ; les données de l'appareil restent intactes
    setMigration(null)
  }, [sb])

  return { available: !!sb, session, migration, signIn, signOut }
}
