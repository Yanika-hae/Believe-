// Accès au profil en ligne : lecture du seul profil de l'utilisateur connecté (RLS) et mise à jour limitée aux colonnes éditables.
// Les colonnes gérées par le serveur (role, abonnement, essai, suspension, e-mail) ne sont jamais envoyées : la base les refuserait de toute façon.
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

export const CloudProfile = z.object({
  id: z.string().uuid(),
  email: z.string().nullable(),
  full_name: z.string().nullable(),
  language: z.enum(['fr', 'en']),
  goal: z.enum(['elegance', 'discipline', 'sport', 'spiritualite']).nullable(),
  subscription_tier: z.enum(['free', 'pro', 'founder']),
  pro_trial_ends_at: z.string().nullable(),
  is_migrated: z.boolean(),
  role: z.enum(['user', 'admin']).default('user'),
  referral_code: z.string().nullable().default(null),
})
export type CloudProfile = z.infer<typeof CloudProfile>

export const ProfilePatch = z.object({
  full_name: z.string().trim().min(1).max(120).nullable().optional(),
  language: z.enum(['fr', 'en']).optional(),
  goal: z.enum(['elegance', 'discipline', 'sport', 'spiritualite']).nullable().optional(),
  /** Profil corps et cheveux (Art. 9) : accepté par la base seulement avec le consentement « body_hair ». */
  body_hair_profile_json: z.record(z.string().max(40)).optional(),
}).strict()
export type ProfilePatch = z.infer<typeof ProfilePatch>

const COLUMNS = 'id, email, full_name, language, goal, subscription_tier, pro_trial_ends_at, is_migrated, role, referral_code'

export async function getCloudProfile(sb: SupabaseClient, uid: string): Promise<CloudProfile | null> {
  const { data, error } = await sb.from('profiles').select(COLUMNS).eq('id', uid).maybeSingle()
  if (error || !data) return null
  const p = CloudProfile.safeParse(data)
  return p.success ? p.data : null
}

export async function updateCloudProfile(sb: SupabaseClient, uid: string, patch: ProfilePatch): Promise<boolean> {
  const p = ProfilePatch.safeParse(patch)
  if (!p.success || Object.keys(p.data).length === 0) return false
  const { error } = await sb.from('profiles').update(p.data).eq('id', uid)
  return !error
}
