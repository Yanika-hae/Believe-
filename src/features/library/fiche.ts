// Believe Pro : demande d'une fiche pour n'importe quel livre (fonction serveur library-fiche). Réponse validée par Zod.
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

export const FicheRequest = z.object({ title: z.string().trim().min(2).max(160), author: z.string().trim().min(2).max(120) }).strict()
const Res = z.object({ ok: z.boolean(), id: z.string().uuid().optional(), title: z.string().optional(), code: z.string().optional() })
export type FicheOutcome = { kind: 'ok'; id: string; title: string } | { kind: 'error'; code: string }
export const FICHE_ERR: Record<string, string> = {
  pro_required: 'Les fiches à la demande sont réservées à Believe Pro.',
  daily_limit: 'Tu as préparé beaucoup de fiches aujourd’hui : reprends demain.',
  not_configured: 'Les fiches à la demande arrivent très bientôt.',
  unknown_book: 'Ce livre n’a pas été trouvé : vérifie le titre et l’auteur.',
}

export async function requestFiche(sb: SupabaseClient, input: z.input<typeof FicheRequest>): Promise<FicheOutcome> {
  const req = FicheRequest.safeParse(input)
  if (!req.success) return { kind: 'error', code: 'invalid' }
  const { data, error } = await sb.functions.invoke<unknown>('library-fiche', { body: req.data })
  let body: unknown = data
  if (error && 'context' in error && error.context instanceof Response) { try { body = await error.context.json() } catch { body = null } }
  const r = Res.safeParse(body)
  if (!r.success) return { kind: 'error', code: 'network' }
  return r.data.ok && r.data.id ? { kind: 'ok', id: r.data.id, title: r.data.title ?? '' } : { kind: 'error', code: r.data.code ?? 'error' }
}
