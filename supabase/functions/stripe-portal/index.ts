// POST /stripe-portal — lien vers le Portail client Stripe (résiliation en 3 clics, factures, moyen de paiement) ; JWT requis.
import { adminClient, HttpError, json, requireUser, serve } from '../_shared/http.ts'
import { denoEnv } from '../_shared/env.ts'
import { StripeError, stripeApi } from '../_shared/stripe.ts'

serve('POST', async req => {
  const user = await requireUser(req)
  const secretKey = denoEnv('STRIPE_SECRET_KEY'), appUrl = (denoEnv('APP_URL') ?? '').replace(/\/+$/, '')
  if (!secretKey || !appUrl) throw new HttpError(503, 'billing_not_configured')
  const { data, error } = await adminClient().from('profiles').select('stripe_customer_id').eq('id', user.id).single()
  if (error) throw new HttpError(503, 'unavailable')
  const customer = data?.stripe_customer_id as string | null
  if (!customer) throw new HttpError(404, 'no_web_subscription') // abonnement pris sur iOS / Android : il se gère dans la boutique
  try {
    const s = await stripeApi('POST', '/v1/billing_portal/sessions', { customer, return_url: appUrl + '/#/1' }, { secretKey })
    const url = String(s.url ?? '')
    if (!url.startsWith('https://billing.stripe.com/')) throw new HttpError(503, 'billing_unavailable')
    return json(req, 200, { ok: true, url })
  } catch (e) {
    if (e instanceof StripeError) throw new HttpError(503, 'billing_unavailable')
    throw e
  }
})
