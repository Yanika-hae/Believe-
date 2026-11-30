// POST /stripe-checkout — crée une session Stripe Checkout (Web) pour Believe Pro (JWT requis).
// Les adresses de retour viennent du serveur (APP_URL), jamais de la requête : aucune redirection ouverte possible.
// Believe ne voit aucune donnée bancaire : la saisie se fait sur la page hébergée par Stripe.
import { z } from 'zod'
import { adminClient, HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { denoEnv } from '../_shared/env.ts'
import { StripeError, stripeApi } from '../_shared/stripe.ts'

const Body = z.object({ plan: z.enum(['monthly', 'yearly']), locale: z.enum(['fr', 'en']).default('fr') }).strict()

const need = (k: string): string => {
  const v = denoEnv(k)
  if (!v) throw new HttpError(503, 'billing_not_configured')
  return v
}

serve('POST', async req => {
  const user = await requireUser(req)
  const body = Body.safeParse(await readJson(req, 4096))
  if (!body.success) throw new HttpError(422, 'invalid_payload')

  const secretKey = need('STRIPE_SECRET_KEY')
  const price = need(body.data.plan === 'monthly' ? 'STRIPE_PRICE_PRO_MONTHLY' : 'STRIPE_PRICE_PRO_YEARLY')
  const appUrl = need('APP_URL').replace(/\/+$/, '')
  if (!/^https:\/\/|^http:\/\/localhost(:\d+)?$/.test(appUrl)) throw new HttpError(503, 'billing_not_configured')

  const db = adminClient()
  const { data: active, error: ae } = await db.from('subscriptions').select('id').eq('user_id', user.id).eq('provider', 'stripe').in('status', ['active', 'trialing', 'past_due']).limit(1)
  if (ae) throw new HttpError(503, 'unavailable')
  if (active && active.length) throw new HttpError(409, 'already_subscribed')

  const { data: prof, error: pe } = await db.from('profiles').select('stripe_customer_id, email').eq('id', user.id).single()
  if (pe || !prof) throw new HttpError(503, 'unavailable')

  try {
    let customer = prof.stripe_customer_id as string | null
    if (!customer) {
      const c = await stripeApi('POST', '/v1/customers', { email: prof.email ?? undefined, metadata: { user_id: user.id } }, { secretKey, idempotencyKey: 'customer-' + user.id })
      customer = String(c.id)
      const { error } = await db.from('profiles').update({ stripe_customer_id: customer }).eq('id', user.id).is('stripe_customer_id', null)
      if (error) throw new HttpError(503, 'unavailable')
    }
    const session = await stripeApi('POST', '/v1/checkout/sessions', {
      mode: 'subscription',
      customer,
      client_reference_id: user.id,
      line_items: [{ price, quantity: 1 }],
      subscription_data: { metadata: { user_id: user.id } },
      allow_promotion_codes: true,
      locale: body.data.locale,
      billing_address_collection: 'auto',
      success_url: appUrl + '/?checkout=success#/1',
      cancel_url: appUrl + '/?checkout=cancel#/1',
      // Code de la consommation : l'accès est immédiat, à la demande expresse de l'utilisateur, qui renonce ainsi au délai de rétractation.
      custom_text: { submit: { message: body.data.locale === 'en'
        ? 'By subscribing, you ask for immediate access to Believe Pro and waive your 14-day right of withdrawal. Cancel anytime from your account.'
        : 'En vous abonnant, vous demandez l’accès immédiat à Believe Pro et renoncez au délai de rétractation de 14 jours. Résiliable à tout moment depuis votre compte.' } },
      ...(denoEnv('STRIPE_REQUIRE_TOS') === 'true' ? { consent_collection: { terms_of_service: 'required' } } : {}),
    }, { secretKey })
    const url = String(session.url ?? '')
    if (!url.startsWith('https://checkout.stripe.com/')) throw new HttpError(503, 'billing_unavailable')
    return json(req, 200, { ok: true, url })
  } catch (e) {
    if (e instanceof StripeError) throw new HttpError(503, 'billing_unavailable')
    throw e
  }
})
