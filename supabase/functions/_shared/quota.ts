// Accès Pro et quotas côté serveur (réservation atomique via public.consume_quota, voir migration 0400).
import { z } from 'zod'
import { adminClient, HttpError } from './http.ts'

const Quota = z.object({ allowed: z.boolean(), reason: z.enum(['daily', 'burst']).nullable(), used: z.number(), remaining: z.number().nullable(), log_id: z.string().uuid().optional() })
export type Quota = z.infer<typeof Quota>

export async function isPro(userId: string): Promise<boolean> {
  const { data, error } = await adminClient().rpc('has_pro_access', { p_user: userId })
  if (error) throw new HttpError(503, 'unavailable')
  return data === true
}

export async function consume(userId: string, feature: string, daily: number, burst: number): Promise<Quota> {
  const { data, error } = await adminClient().rpc('consume_quota', { p_user: userId, p_feature: feature, p_daily_limit: daily, p_burst_limit: burst })
  if (error) throw new HttpError(503, 'unavailable')
  const q = Quota.safeParse(data)
  if (!q.success) throw new HttpError(503, 'unavailable')
  return q.data
}

/** Reporte la consommation réelle (jetons, modèle) sur la ligne réservée ; sans contenu. */
export async function settle(logId: string | undefined, tokens: number, model: string | null): Promise<void> {
  if (!logId) return
  await adminClient().from('ai_usage_logs').update({ tokens_used: tokens, model }).eq('id', logId)
}

/** Rend une unité de quota quand le service n'a rien produit (l'utilisateur ne paie pas une panne). */
export async function refund(logId: string | undefined): Promise<void> {
  if (!logId) return
  await adminClient().from('ai_usage_logs').delete().eq('id', logId)
}
