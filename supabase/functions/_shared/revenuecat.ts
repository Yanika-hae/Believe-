// RevenueCat (achats intégrés iOS / Android) : contrat du webhook et conversion en ligne de public.subscriptions (module pur).
import { z } from 'zod'
import type { SubscriptionRow, SubStatus } from './stripe.ts'
import { safeEqual } from './stripe.ts'
import { isUuid } from './uuidv5.ts'

export const RcWebhook = z.object({
  api_version: z.string().optional(),
  event: z.object({
    id: z.string().min(1).max(200),
    type: z.string().min(1).max(60),
    event_timestamp_ms: z.number().int(),
    app_user_id: z.string().max(200).optional(),
    original_app_user_id: z.string().max(200).optional(),
    aliases: z.array(z.string().max(200)).max(50).optional(),
    product_id: z.string().max(200).optional(),
    original_transaction_id: z.string().max(200).nullable().optional(),
    expiration_at_ms: z.number().int().nullable().optional(),
    store: z.string().max(40).optional(),
    environment: z.enum(['SANDBOX', 'PRODUCTION']).optional(),
    transferred_from: z.array(z.string().max(200)).max(50).optional(),
    transferred_to: z.array(z.string().max(200)).max(50).optional(),
  }).passthrough(),
}).passthrough()
export type RcEvent = z.infer<typeof RcWebhook>['event']

/** RevenueCat envoie la valeur d'en-tête Authorization configurée dans son tableau de bord : on accepte « Bearer <secret> » ou le secret seul. */
export function rcAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false
  return safeEqual(header, 'Bearer ' + secret) || safeEqual(header, secret)
}

const STORE: Record<string, string> = {
  APP_STORE: 'app_store', MAC_APP_STORE: 'mac_app_store', PLAY_STORE: 'play_store', STRIPE: 'stripe', AMAZON: 'amazon', PROMOTIONAL: 'promotional', RC_BILLING: 'rc_billing',
}

/** Identifiants Supabase (UUID) candidats pour l'événement, du plus fiable au moins fiable ; les identifiants anonymes RevenueCat sont ignorés. */
export function rcUserCandidates(e: RcEvent): string[] {
  const all = [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])].filter((x): x is string => !!x && isUuid(x))
  return [...new Set(all.map(x => x.toLowerCase()))]
}

export type RcAction =
  | { kind: 'upsert'; row: SubscriptionRow }
  | { kind: 'transfer'; from: string[]; to: string[] }
  | { kind: 'ignore'; why: 'test' | 'unknown_type' | 'sandbox' | 'no_expiration_info' }

export function rcAction(e: RcEvent, allowSandbox: boolean): RcAction {
  const env = e.environment === 'SANDBOX' ? 'sandbox' : 'production'
  if (e.type === 'TEST') return { kind: 'ignore', why: 'test' }
  if (env === 'sandbox' && !allowSandbox) return { kind: 'ignore', why: 'sandbox' }
  if (e.type === 'TRANSFER') {
    const ids = (xs?: string[]) => (xs ?? []).filter(isUuid).map(x => x.toLowerCase())
    return { kind: 'transfer', from: ids(e.transferred_from), to: ids(e.transferred_to) }
  }
  let status: SubStatus
  let cancel = false
  switch (e.type) {
    case 'INITIAL_PURCHASE': case 'RENEWAL': case 'PRODUCT_CHANGE': case 'UNCANCELLATION':
    case 'NON_RENEWING_PURCHASE': case 'SUBSCRIPTION_EXTENDED': case 'TEMPORARY_ENTITLEMENT_GRANT':
      status = 'active'; break
    case 'CANCELLATION': case 'SUBSCRIPTION_PAUSED':
      status = 'active'; cancel = true; break // accès conservé jusqu'à la fin de la période payée
    case 'BILLING_ISSUE':
      status = 'past_due'; break
    case 'EXPIRATION':
      status = 'expired'; break
    default:
      return { kind: 'ignore', why: 'unknown_type' }
  }
  const exp = e.expiration_at_ms ?? null
  if (status !== 'expired' && exp === null && e.type !== 'NON_RENEWING_PURCHASE') return { kind: 'ignore', why: 'no_expiration_info' }
  return {
    kind: 'upsert',
    row: {
      provider: 'revenuecat',
      external_id: e.original_transaction_id || `${e.store ?? 'store'}:${e.product_id ?? 'product'}`,
      product_id: e.product_id ?? null,
      store: e.store ? STORE[e.store] ?? null : null,
      status,
      current_period_end: exp ? new Date(exp).toISOString() : null,
      cancel_at_period_end: cancel,
      environment: env,
    },
  }
}
