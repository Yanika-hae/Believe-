// Stripe sans SDK : appels REST (form-urlencoded), vérification cryptographique des webhooks, conversion des abonnements.
// Module pur (fetch injectable) : testé hors Deno. Aucune donnée bancaire ne transite par Believe (Checkout et Portail hébergés par Stripe).
import { z } from 'zod'

export const STRIPE_API_VERSION = '2024-06-20'

type Param = string | number | boolean | null | undefined | Param[] | { [k: string]: Param }

/** Encodage « à la Stripe » des objets et tableaux imbriqués : a[b][0][c]=x. Les valeurs null/undefined sont omises. */
export function formEncode(params: Record<string, Param>): string {
  const out: string[] = []
  const walk = (key: string, v: Param) => {
    if (v === null || v === undefined) return
    if (Array.isArray(v)) { v.forEach((x, i) => walk(`${key}[${i}]`, x)); return }
    if (typeof v === 'object') { for (const [k, x] of Object.entries(v)) walk(`${key}[${k}]`, x); return }
    out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)))
  }
  for (const [k, v] of Object.entries(params)) walk(k, v)
  return out.join('&')
}

export class StripeError extends Error {
  constructor(public status: number, public stripeCode: string | null) { super('stripe_' + status) }
}

export interface StripeOpts { secretKey: string; fetchImpl?: typeof fetch; idempotencyKey?: string }

export async function stripeApi(method: 'GET' | 'POST' | 'DELETE', path: string, params: Record<string, Param> | null, o: StripeOpts): Promise<Record<string, unknown>> {
  if (!/^\/v1\/[a-z_/]+(\/[A-Za-z0-9_]+)?(\/[a-z_]+)?$/.test(path)) throw new StripeError(0, 'bad_path')
  const body = params ? formEncode(params) : ''
  const url = 'https://api.stripe.com' + path + (method === 'GET' && body ? '?' + body : '')
  const headers: Record<string, string> = { authorization: 'Bearer ' + o.secretKey, 'stripe-version': STRIPE_API_VERSION }
  if (method !== 'GET') headers['content-type'] = 'application/x-www-form-urlencoded'
  if (o.idempotencyKey) headers['idempotency-key'] = o.idempotencyKey
  let res: Response
  try {
    res = await (o.fetchImpl ?? fetch)(url, { method, headers, body: method === 'GET' ? undefined : body, signal: AbortSignal.timeout(15_000) })
  } catch {
    throw new StripeError(0, 'network')
  }
  let json: unknown = null
  try { json = await res.json() } catch { json = null }
  if (!res.ok) {
    const code = (json as { error?: { code?: unknown } } | null)?.error?.code
    throw new StripeError(res.status, typeof code === 'string' ? code : null)
  }
  if (!json || typeof json !== 'object') throw new StripeError(res.status, 'bad_json')
  return json as Record<string, unknown>
}

// ------------------------------------------------------------------ Webhooks : signature « Stripe-Signature: t=…,v1=… »
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('')

/** Comparaison à durée constante (pas de fuite par le temps de réponse). */
export function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b)
  let diff = ea.length ^ eb.length
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0)
  return diff === 0
}

export async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))
}

/** Vérifie la signature d'un webhook Stripe sur le corps BRUT ; refuse les événements trop anciens (rejeu). */
export async function verifyStripeSignature(rawBody: string, header: string | null, secret: string, nowSec: number, toleranceSec = 300): Promise<boolean> {
  if (!header || !secret) return false
  let t: number | null = null
  const v1: string[] = []
  for (const part of header.split(',')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const k = part.slice(0, i).trim(), v = part.slice(i + 1).trim()
    if (k === 't' && /^\d{1,12}$/.test(v)) t = Number(v)
    if (k === 'v1' && /^[0-9a-f]{64}$/.test(v)) v1.push(v)
  }
  if (t === null || v1.length === 0 || Math.abs(nowSec - t) > toleranceSec) return false
  const expected = await hmacSha256Hex(secret, `${t}.${rawBody}`)
  return v1.some(s => safeEqual(s, expected))
}

// ------------------------------------------------------------------ Événements et abonnements
export const StripeEvent = z.object({
  id: z.string().regex(/^evt_[A-Za-z0-9]+$/),
  type: z.string().max(100),
  created: z.number().int(),
  livemode: z.boolean().optional(),
  data: z.object({ object: z.record(z.unknown()) }),
}).passthrough()
export type StripeEvent = z.infer<typeof StripeEvent>

const StripeSub = z.object({
  id: z.string().regex(/^sub_[A-Za-z0-9]+$/),
  customer: z.union([z.string(), z.object({ id: z.string() }).passthrough()]),
  status: z.string(),
  cancel_at_period_end: z.boolean().optional(),
  current_period_end: z.number().int().nullable().optional(),
  metadata: z.record(z.string()).optional(),
  livemode: z.boolean().optional(),
  items: z.object({ data: z.array(z.object({ current_period_end: z.number().int().optional(), price: z.object({ id: z.string() }).passthrough().optional() }).passthrough()) }).passthrough().optional(),
}).passthrough()

export type SubStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired' | 'paused' | 'incomplete'

export interface SubscriptionRow {
  provider: 'stripe' | 'revenuecat'
  external_id: string
  product_id: string | null
  store: string | null
  status: SubStatus
  current_period_end: string | null
  cancel_at_period_end: boolean
  environment: 'production' | 'sandbox'
}

const STATUS: Record<string, SubStatus> = {
  active: 'active', trialing: 'trialing', past_due: 'past_due', canceled: 'canceled', unpaid: 'canceled',
  incomplete: 'incomplete', incomplete_expired: 'expired', paused: 'paused',
}

/** Abonnement Stripe → ligne de public.subscriptions (+ indices pour retrouver l'utilisateur). Compatible avec les versions d'API où la fin de période est portée par les articles. */
export function rowFromStripeSubscription(obj: unknown): { row: SubscriptionRow; customer: string; userHint: string | null } | null {
  const s = StripeSub.safeParse(obj)
  if (!s.success) return null
  const ends = [s.data.current_period_end ?? null, ...(s.data.items?.data ?? []).map(i => i.current_period_end ?? null)].filter((x): x is number => typeof x === 'number')
  const end = ends.length ? Math.max(...ends) : null
  return {
    row: {
      provider: 'stripe',
      external_id: s.data.id,
      product_id: s.data.items?.data[0]?.price?.id ?? null,
      store: 'stripe',
      status: STATUS[s.data.status] ?? 'incomplete',
      current_period_end: end ? new Date(end * 1000).toISOString() : null,
      cancel_at_period_end: s.data.cancel_at_period_end ?? false,
      environment: s.data.livemode === false ? 'sandbox' : 'production',
    },
    customer: typeof s.data.customer === 'string' ? s.data.customer : s.data.customer.id,
    userHint: s.data.metadata?.user_id ?? null,
  }
}

/** Identifiant d'abonnement porté par un objet d'événement (session Checkout, facture ancienne ou nouvelle forme, abonnement). */
export function subscriptionIdOf(type: string, obj: Record<string, unknown>): string | null {
  const pick = (v: unknown): string | null => {
    if (typeof v === 'string' && /^sub_[A-Za-z0-9]+$/.test(v)) return v
    if (v && typeof v === 'object' && typeof (v as { id?: unknown }).id === 'string') return pick((v as { id: string }).id)
    return null
  }
  if (type.startsWith('customer.subscription.')) return pick(obj.id)
  if (type === 'checkout.session.completed') return pick(obj.subscription)
  if (type.startsWith('invoice.')) {
    const parent = obj.parent as { subscription_details?: { subscription?: unknown } } | undefined
    return pick(obj.subscription) ?? pick(parent?.subscription_details?.subscription)
  }
  return null
}

export const HANDLED_STRIPE_EVENTS = new Set([
  'checkout.session.completed', 'invoice.payment_succeeded', 'invoice.paid',
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
])
