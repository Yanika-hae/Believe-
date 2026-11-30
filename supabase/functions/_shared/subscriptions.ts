// Écritures serveur partagées par les webhooks : idempotence (stripe_webhook_events), mise à jour des abonnements, recalcul du niveau d'accès.
import { adminClient, HttpError } from './http.ts'
import type { SubscriptionRow } from './stripe.ts'

export async function alreadyProcessed(eventId: string): Promise<boolean> {
  const { data, error } = await adminClient().from('stripe_webhook_events').select('event_id').eq('event_id', eventId).maybeSingle()
  if (error) throw new HttpError(503, 'unavailable')
  return !!data
}

/** Marque l'événement comme traité APRÈS le traitement : en cas d'échec, le fournisseur réessaie (le traitement est lui-même idempotent). */
export async function markProcessed(eventId: string, provider: 'stripe' | 'revenuecat', type: string): Promise<void> {
  const { error } = await adminClient().from('stripe_webhook_events').upsert({ event_id: eventId, provider, event_type: type.slice(0, 100) }, { onConflict: 'event_id', ignoreDuplicates: true })
  if (error) throw new HttpError(503, 'unavailable')
}

/** Enregistre l'état d'un abonnement, sauf si un état plus récent est déjà connu (webhooks reçus dans le désordre). */
export async function saveSubscription(userId: string, row: SubscriptionRow, eventAt: Date): Promise<void> {
  const db = adminClient()
  const { data: existing, error: e1 } = await db.from('subscriptions').select('source_event_at, user_id').eq('provider', row.provider).eq('external_id', row.external_id).maybeSingle()
  if (e1) throw new HttpError(503, 'unavailable')
  if (existing && new Date(existing.source_event_at as string).getTime() > eventAt.getTime()) return
  const { error } = await db.from('subscriptions').upsert({ ...row, user_id: userId, source_event_at: eventAt.toISOString() }, { onConflict: 'provider,external_id' })
  if (error) throw new HttpError(503, 'unavailable')
  // Abonnement rattaché auparavant à un autre compte (transfert, restauration) : l'ancien compte est recalculé aussi.
  if (existing && existing.user_id !== userId) await refreshTier(existing.user_id as string)
  await refreshTier(userId)
}

export async function refreshTier(userId: string): Promise<void> {
  const { error } = await adminClient().rpc('refresh_subscription_tier', { p_user: userId })
  if (error) throw new HttpError(503, 'unavailable')
}

export async function existingUser(candidates: string[]): Promise<string | null> {
  if (!candidates.length) return null
  const { data, error } = await adminClient().from('profiles').select('id').in('id', candidates)
  if (error) throw new HttpError(503, 'unavailable')
  const found = new Set((data ?? []).map(r => r.id as string))
  return candidates.find(c => found.has(c)) ?? null
}
