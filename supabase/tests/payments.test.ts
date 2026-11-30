// @vitest-environment node
// Paiements : signature des webhooks Stripe (vérifiée contre une implémentation indépendante), encodage, conversions Stripe / RevenueCat.
import { createHmac } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { formEncode, rowFromStripeSubscription, safeEqual, StripeError, stripeApi, subscriptionIdOf, verifyStripeSignature } from '../functions/_shared/stripe.ts'
import { rcAction, rcAuthorized, rcUserCandidates, RcWebhook, type RcEvent } from '../functions/_shared/revenuecat.ts'

const SECRET = 'whsec_test_0123456789abcdef'
const sign = (body: string, t: number, secret = SECRET) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`
const NOW = 1_764_500_000

describe('Webhook Stripe : vérification cryptographique', () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'invoice.paid' })
  it('signature valide acceptée', async () => expect(await verifyStripeSignature(body, sign(body, NOW), SECRET, NOW)).toBe(true))
  it('plusieurs v1 (rotation du secret) : une seule valide suffit', async () => {
    const h = `t=${NOW},v1=${'0'.repeat(64)},` + sign(body, NOW).split(',')[1]
    expect(await verifyStripeSignature(body, h, SECRET, NOW)).toBe(true)
  })
  it.each([
    ['corps modifié', () => verifyStripeSignature(body.replace('paid', 'free'), sign(body, NOW), SECRET, NOW)],
    ['mauvais secret', () => verifyStripeSignature(body, sign(body, NOW, 'whsec_autre'), SECRET, NOW)],
    ['rejeu de plus de 5 minutes', () => verifyStripeSignature(body, sign(body, NOW - 301), SECRET, NOW)],
    ['en-tête absent', () => verifyStripeSignature(body, null, SECRET, NOW)],
    ['en-tête mal formé', () => verifyStripeSignature(body, 'v1=abc', SECRET, NOW)],
    ['secret serveur vide', () => verifyStripeSignature(body, sign(body, NOW, ''), '', NOW)],
  ])('refus : %s', async (_, f) => expect(await f()).toBe(false))
  it('comparaison à durée constante correcte', () => {
    expect(safeEqual('abc', 'abc')).toBe(true); expect(safeEqual('abc', 'abd')).toBe(false); expect(safeEqual('abc', 'abcd')).toBe(false)
  })
})

describe('API Stripe', () => {
  it('encodage des paramètres imbriqués comme l’attend Stripe', () => {
    expect(formEncode({ mode: 'subscription', line_items: [{ price: 'price_1', quantity: 1 }], metadata: { user_id: 'u' }, skip: undefined, n: null }))
      .toBe('mode=subscription&line_items%5B0%5D%5Bprice%5D=price_1&line_items%5B0%5D%5Bquantity%5D=1&metadata%5Buser_id%5D=u')
  })
  it('clé secrète dans l’en-tête, version d’API figée, clé d’idempotence transmise', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: 'cus_1' }), { status: 200 }))
    await stripeApi('POST', '/v1/customers', { email: 'a@b.c' }, { secretKey: 'sk_test_x', fetchImpl: f as unknown as typeof fetch, idempotencyKey: 'customer-u' })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    const h = init.headers as Record<string, string>
    expect(url).toBe('https://api.stripe.com/v1/customers'); expect(h.authorization).toBe('Bearer sk_test_x'); expect(h['idempotency-key']).toBe('customer-u'); expect(h['stripe-version']).toBe('2024-06-20')
  })
  it('erreur Stripe ou chemin inattendu : StripeError, sans fuite de détails', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'resource_missing', message: 'détail interne' } }), { status: 404 }))
    await expect(stripeApi('GET', '/v1/subscriptions/sub_1', null, { secretKey: 'k', fetchImpl: f as unknown as typeof fetch })).rejects.toMatchObject({ status: 404, stripeCode: 'resource_missing' })
    await expect(stripeApi('GET', '/v1/../admin', null, { secretKey: 'k', fetchImpl: f as unknown as typeof fetch })).rejects.toBeInstanceOf(StripeError)
  })
})

describe('Abonnements Stripe → table unifiée', () => {
  const base = { id: 'sub_123', customer: 'cus_9', status: 'active', cancel_at_period_end: false, current_period_end: 1_767_000_000, metadata: { user_id: 'u-1' }, livemode: true, items: { data: [{ price: { id: 'price_m' } }] } }
  it('abonnement actif', () => {
    expect(rowFromStripeSubscription(base)).toEqual({
      row: { provider: 'stripe', external_id: 'sub_123', product_id: 'price_m', store: 'stripe', status: 'active', current_period_end: new Date(1_767_000_000_000).toISOString(), cancel_at_period_end: false, environment: 'production' },
      customer: 'cus_9', userHint: 'u-1',
    })
  })
  it('fin de période portée par les articles (versions d’API récentes) et statuts Stripe convertis', () => {
    const r = rowFromStripeSubscription({ ...base, current_period_end: undefined, items: { data: [{ current_period_end: 1_768_000_000, price: { id: 'p' } }] } })
    expect(r?.row.current_period_end).toBe(new Date(1_768_000_000_000).toISOString())
    expect(rowFromStripeSubscription({ ...base, status: 'unpaid' })?.row.status).toBe('canceled')
    expect(rowFromStripeSubscription({ ...base, status: 'incomplete_expired' })?.row.status).toBe('expired')
    expect(rowFromStripeSubscription({ ...base, livemode: false })?.row.environment).toBe('sandbox')
    expect(rowFromStripeSubscription({ id: 'pas-un-abonnement' })).toBeNull()
  })
  it('identifiant d’abonnement retrouvé dans chaque type d’événement écouté', () => {
    expect(subscriptionIdOf('checkout.session.completed', { subscription: 'sub_A' })).toBe('sub_A')
    expect(subscriptionIdOf('invoice.payment_succeeded', { subscription: 'sub_B' })).toBe('sub_B')
    expect(subscriptionIdOf('invoice.paid', { parent: { subscription_details: { subscription: 'sub_C' } } })).toBe('sub_C')
    expect(subscriptionIdOf('customer.subscription.deleted', { id: 'sub_D' })).toBe('sub_D')
    expect(subscriptionIdOf('checkout.session.completed', { subscription: null })).toBeNull()
  })
})

describe('RevenueCat', () => {
  const U = '3f1d8a52-9c3e-4b7a-8e2d-4c9b1a7e3f60'
  const ev = (over: Partial<RcEvent> = {}): RcEvent => ({ id: 'e1', type: 'INITIAL_PURCHASE', event_timestamp_ms: 1_764_500_000_000, app_user_id: U, product_id: 'believe_pro_monthly', original_transaction_id: '1000000123', expiration_at_ms: 1_767_000_000_000, store: 'APP_STORE', environment: 'PRODUCTION', ...over })

  it('secret d’en-tête vérifié (« Bearer » ou brut), secret trop court refusé', () => {
    expect(rcAuthorized('Bearer s3cret-0123456789', 's3cret-0123456789')).toBe(true)
    expect(rcAuthorized('s3cret-0123456789', 's3cret-0123456789')).toBe(true)
    expect(rcAuthorized('Bearer autre', 's3cret-0123456789')).toBe(false)
    expect(rcAuthorized('Bearer court', 'court')).toBe(false)
    expect(rcAuthorized(null, 's3cret-0123456789')).toBe(false)
  })

  it('achat initial → actif jusqu’à l’expiration, boutique et produit conservés', () => {
    expect(rcAction(ev(), false)).toEqual({ kind: 'upsert', row: { provider: 'revenuecat', external_id: '1000000123', product_id: 'believe_pro_monthly', store: 'app_store', status: 'active', current_period_end: new Date(1_767_000_000_000).toISOString(), cancel_at_period_end: false, environment: 'production' } })
  })

  it('résiliation : accès conservé jusqu’à la fin de période ; expiration : coupé ; incident de paiement : relance', () => {
    expect(rcAction(ev({ type: 'CANCELLATION' }), false)).toMatchObject({ row: { status: 'active', cancel_at_period_end: true } })
    expect(rcAction(ev({ type: 'EXPIRATION' }), false)).toMatchObject({ row: { status: 'expired' } })
    expect(rcAction(ev({ type: 'BILLING_ISSUE' }), false)).toMatchObject({ row: { status: 'past_due' } })
  })

  it('bac à sable ignoré en production, accepté en recette ; TEST et types inconnus ignorés', () => {
    expect(rcAction(ev({ environment: 'SANDBOX' }), false)).toEqual({ kind: 'ignore', why: 'sandbox' })
    expect(rcAction(ev({ environment: 'SANDBOX' }), true)).toMatchObject({ kind: 'upsert', row: { environment: 'sandbox' } })
    expect(rcAction(ev({ type: 'TEST' }), true)).toEqual({ kind: 'ignore', why: 'test' })
    expect(rcAction(ev({ type: 'NOUVEAU_TYPE' }), true)).toEqual({ kind: 'ignore', why: 'unknown_type' })
  })

  it('utilisateur : seuls les UUID Supabase comptent (identifiants anonymes RevenueCat ignorés) ; transfert', () => {
    expect(rcUserCandidates(ev({ app_user_id: '$RCAnonymousID:abc', aliases: [U.toUpperCase(), 'x'] }))).toEqual([U])
    expect(rcAction(ev({ type: 'TRANSFER', transferred_from: ['$RCAnonymousID:x', U], transferred_to: [U] }), false)).toEqual({ kind: 'transfer', from: [U], to: [U] })
  })

  it('contrat du webhook', () => {
    expect(RcWebhook.safeParse({ api_version: '1.0', event: ev() }).success).toBe(true)
    expect(RcWebhook.safeParse({ event: { type: 'RENEWAL' } }).success).toBe(false)
  })
})
