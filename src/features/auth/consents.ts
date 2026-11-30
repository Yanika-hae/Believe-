// Consentements RGPD Art. 9 : explicites, jamais pré-cochés, horodatés, révocables à tout moment sans bloquer le reste de l'application.
// Preuve locale dans l'état (art9) et, une fois connecté, dans public.user_consents (le journal user_consent_events est tenu par la base).
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { ART9, ART9_VERSION, type Art9, type State } from '../../lib'

export const ART9_TEXT: Record<Art9, { title: string; body: string }> = {
  health_sport: {
    title: 'Santé et sport',
    body: 'J’accepte que Believe enregistre mes pas, mes séances, mon poids et mon profil physique pour suivre mes progrès, et les sauvegarde sur mon compte si je me connecte.',
  },
  body_hair: {
    title: 'Profil corps et cheveux',
    body: 'J’accepte que Believe enregistre mon profil corps et cheveux (facultatif) pour personnaliser les conseils de soin.',
  },
  spiritual_prayers: {
    title: 'Prières et réflexions spirituelles',
    body: 'J’accepte que Believe enregistre mes prières et gratitudes. Avec Believe Pro, elles sont sauvegardées sur mon compte, chiffrées par mon appareil.',
  },
}

/** Enregistre un choix (accord ou retrait) dans l'état local, avec la date et la version du texte. */
export function setLocalConsent(s: State, type: Art9, granted: boolean, now = new Date()): void {
  s.art9 = { ...(s.art9 ?? {}), [type]: { g: granted, at: now.toISOString(), v: ART9_VERSION } }
}

export const hasLocalConsent = (s: Readonly<State>, type: Art9): boolean => s.art9?.[type]?.g === true

const Row = z.object({ consent_type: z.enum(['health_sport', 'body_hair', 'spiritual_prayers']), granted: z.boolean(), version: z.string(), updated_at: z.string() })

/** Recopie dans le compte en ligne les choix faits sur l'appareil (seuls les choix explicites sont envoyés). */
export async function pushConsents(sb: SupabaseClient, uid: string, s: Readonly<State>): Promise<boolean> {
  const rows = ART9.flatMap(t => {
    const e = s.art9?.[t]
    return e ? [{ user_id: uid, consent_type: t, granted: e.g, version: e.v }] : []
  })
  if (!rows.length) return true
  const { error } = await sb.from('user_consents').upsert(rows, { onConflict: 'user_id,consent_type' })
  return !error
}

export async function fetchConsents(sb: SupabaseClient): Promise<z.infer<typeof Row>[] | null> {
  const { data, error } = await sb.from('user_consents').select('consent_type, granted, version, updated_at')
  if (error) return null
  const parsed = z.array(Row).safeParse(data)
  return parsed.success ? parsed.data : null
}
