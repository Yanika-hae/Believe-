// Appels du Compagnon Believe et du scanner depuis l'application (contrats Zod partagés avec les Edge Functions).
// Les erreurs sont traduites en états d'interface sans détail technique ; un dépassement de l'offre gratuite ouvre le paywall doux.
import type { SupabaseClient } from '@supabase/supabase-js'
import { ConsultRequest, ConsultResponse, ScanRequest, ScanResponse } from '../../../supabase/functions/_shared/companion.ts'

export type CompanionOutcome =
  | { kind: 'reply'; text: string; detail: 'condensed' | 'detailed'; remaining: number | null }
  | { kind: 'upgrade' }
  | { kind: 'offline' }
  | { kind: 'error' }

export type ScanOutcome =
  | { kind: 'result'; result: Extract<ScanResponse, { ok: true }>['result']; remaining: number | null }
  | { kind: 'upgrade' } | { kind: 'not_found' } | { kind: 'refused' } | { kind: 'offline' } | { kind: 'error' }

const statusOf = (e: unknown): number | undefined => (e as { context?: { status?: number } } | null)?.context?.status
const bodyOf = async (e: unknown): Promise<unknown> => {
  const ctx = (e as { context?: { json?: () => Promise<unknown> } } | null)?.context
  try { return ctx?.json ? await ctx.json() : null } catch { return null }
}
const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

export async function consultCompanion(sb: SupabaseClient, input: { message: string; history?: { role: 'user' | 'assistant'; text: string }[]; locale?: 'fr' | 'en' }): Promise<CompanionOutcome> {
  const req = ConsultRequest.safeParse(input)
  if (!req.success) return { kind: 'error' }
  if (offline()) return { kind: 'offline' }
  const { data, error } = await sb.functions.invoke<unknown>('ai-consult', { body: req.data })
  if (error) {
    if (statusOf(error) === 429) {
      const b = ConsultResponse.safeParse(await bodyOf(error))
      if (!b.success || (!b.data.ok && b.data.upgrade)) return { kind: 'upgrade' }
    }
    return statusOf(error) === undefined ? { kind: 'offline' } : { kind: 'error' }
  }
  const r = ConsultResponse.safeParse(data)
  if (!r.success || !r.data.ok) return { kind: 'error' }
  // Une réponse de secours (degraded) s'affiche comme les autres : aucune erreur système n'est montrée.
  return { kind: 'reply', text: r.data.reply, detail: r.data.detail, remaining: r.data.remaining }
}

export async function analyzeScan(sb: SupabaseClient, input: unknown): Promise<ScanOutcome> {
  const req = ScanRequest.safeParse(input)
  if (!req.success) return { kind: 'error' }
  if (offline()) return { kind: 'offline' }
  const { data, error } = await sb.functions.invoke<unknown>('scanner-analyze', { body: req.data })
  if (error) {
    const st = statusOf(error)
    if (st === undefined) return { kind: 'offline' }
    const b = ScanResponse.safeParse(await bodyOf(error))
    const code = b.success && !b.data.ok ? b.data.code : null
    if (code === 'daily_limit') return { kind: 'upgrade' }
    if (code === 'product_not_found') return { kind: 'not_found' }
    if (code === 'image_refused') return { kind: 'refused' }
    return { kind: 'error' }
  }
  const r = ScanResponse.safeParse(data)
  return r.success && r.data.ok ? { kind: 'result', result: r.data.result, remaining: r.data.remaining } : { kind: 'error' }
}
