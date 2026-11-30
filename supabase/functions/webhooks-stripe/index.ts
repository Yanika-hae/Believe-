// POST /webhooks-stripe — événements Stripe (pas de JWT : authentifiés par la signature HMAC sur le corps brut).
// Idempotence : un événement déjà traité (stripe_webhook_events) est acquitté sans rien refaire.
// L'état d'abonnement est toujours relu auprès de Stripe (source de vérité) avant d'être enregistré.
import { adminClient, HttpError, json, serve } from '../_shared/http.ts'
import { denoEnv } from '../_shared/env.ts'
import { HANDLED_STRIPE_EVENTS, rowFromStripeSubscription, StripeError, StripeEvent, stripeApi, subscriptionIdOf, verifyStripeSignature } from '../_shared/stripe.ts'
import { alreadyProcessed, existingUser, markProcessed, saveSubscription } from '../_shared/subscriptions.ts'
import { isUuid } from '../_shared/uuidv5.ts'

serve('POST', async req => {
  const secret = denoEnv('STRIPE_WEBHOOK_SECRET'), secretKey = denoEnv('STRIPE_SECRET_KEY')
  if (!secret || !secretKey) throw new HttpError(503, 'billing_not_configured')
  const raw = await req.text()
  if (raw.length > 512 * 1024) throw new HttpError(413, 'payload_too_large')
  if (!(await verifyStripeSignature(raw, req.headers.get('stripe-signature'), secret, Math.floor(Date.now() / 1000)))) throw new HttpError(400, 'bad_signature')

  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { throw new HttpError(400, 'invalid_json') }
  const ev = StripeEvent.safeParse(parsed)
  if (!ev.success) throw new HttpError(400, 'invalid_event')
  const e = ev.data
  if (await alreadyProcessed(e.id)) return json(req, 200, { received: true, duplicate: true })

  if (HANDLED_STRIPE_EVENTS.has(e.type)) {
    const obj = e.data.object
    const subId = subscriptionIdOf(e.type, obj)
    if (subId) {
      let sub: Record<string, unknown>
      try { sub = await stripeApi('GET', '/v1/subscriptions/' + subId, null, { secretKey }) } catch (err) {
        if (err instanceof StripeError && err.status === 404) { await markProcessed(e.id, 'stripe', e.type); return json(req, 200, { received: true }) }
        throw new HttpError(503, 'stripe_unavailable') // Stripe réessaiera
      }
      const conv = rowFromStripeSubscription(sub)
      if (!conv) throw new HttpError(422, 'unexpected_subscription')
      const ref = typeof obj.client_reference_id === 'string' ? obj.client_reference_id : null
      let userId = await existingUser([ref, conv.userHint].filter((x): x is string => !!x && isUuid(x)))
      if (!userId) {
        const { data, error } = await adminClient().from('profiles').select('id').eq('stripe_customer_id', conv.customer).maybeSingle()
        if (error) throw new HttpError(503, 'unavailable')
        userId = (data?.id as string | undefined) ?? null
      }
      if (userId) {
        // Rattache le client Stripe au profil s'il ne l'était pas encore (premier paiement).
        await adminClient().from('profiles').update({ stripe_customer_id: conv.customer }).eq('id', userId).is('stripe_customer_id', null)
        await saveSubscription(userId, conv.row, new Date(e.created * 1000))
      } else {
        console.error('stripe_webhook_orphan') // client Stripe inconnu (compte supprimé) : rien à mettre à jour
      }
    }
  }
  await markProcessed(e.id, 'stripe', e.type)
  return json(req, 200, { received: true })
})
