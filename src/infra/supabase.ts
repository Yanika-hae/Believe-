// Client Supabase de l'application. Facultatif : sans configuration, Believe fonctionne entièrement en local (aucune régression).
// Stockage technique uniquement (session d'authentification) dans localStorage, sous le préfixe « believe: » :
// « Tout supprimer » l'efface avec le reste. Aucun cookie n'est déposé par Believe.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const PublicEnv = z.object({
  VITE_SUPABASE_URL: z.string().regex(/^https:\/\/[a-z0-9-]+\.supabase\.co$|^http:\/\/(localhost|127\.0\.0\.1):\d+$/),
  // Clé publique (anon / publishable). Une clé secrète ne doit jamais se trouver ici : elle est refusée.
  VITE_SUPABASE_ANON_KEY: z.string().min(20).refine(k => !/^sb_secret_/i.test(k) && !isServiceRoleJwt(k), 'clé secrète interdite côté client'),
})

function isServiceRoleJwt(k: string): boolean {
  const p = k.split('.')
  if (p.length !== 3) return false
  try {
    const t = p[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims: unknown = JSON.parse(atob(t + '='.repeat((4 - (t.length % 4)) % 4)))
    return typeof claims === 'object' && claims !== null && (claims as { role?: unknown }).role === 'service_role'
  } catch {
    return false
  }
}

export const AUTH_STORAGE_KEY = 'believe:sb-auth'

let client: SupabaseClient | null | undefined

/** Client Supabase, ou null si le compte en ligne n'est pas configuré (mode 100 % local). */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client
  const env = PublicEnv.safeParse({ VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY })
  if (!env.success) {
    client = null
    return client
  }
  client = createClient(env.data.VITE_SUPABASE_URL, env.data.VITE_SUPABASE_ANON_KEY, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: AUTH_STORAGE_KEY,
      storage: typeof localStorage !== 'undefined' ? localStorage : undefined,
    },
  })
  return client
}

/** Pour les tests : remplace le client (ou le remet à zéro avec undefined). */
export function setSupabaseForTests(c: SupabaseClient | null | undefined): void {
  client = c
}
