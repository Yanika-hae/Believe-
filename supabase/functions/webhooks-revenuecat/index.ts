// POST /webhooks-revenuecat — achats intégrés iOS / Android (authentifiés par le secret d'en-tête, pas de JWT).
// app_user_id = identifiant Supabase de l'utilisateur (Purchases.logIn côté application) : un achat sur mobile débloque aussi le Web.
import { adminClient, HttpError, json, readJson, serve } from '../_shared/http.ts'
import { denoEnv } from '../_shared/env.ts'
import { rcAction, rcAuthorized, rcUserCandidates, RcWebhook } from '../_shared/revenuecat.ts'
import { alreadyProcessed, existingUser, markProcessed, refreshTier, saveSubscription } from '../_shared/subscriptions.ts'

serve('POST', async req => {
  if (!rcAuthorized(req.headers.get('authorization'), denoEnv('REVENUECAT_WEBHOOK_SECRET'))) throw new HttpError(401, 'unauthorized')
  const body = RcWebhook.safeParse(await readJson(req, 256 * 1024))
  if (!body.success) throw new HttpError(400, 'invalid_event')
  const e = body.data.event
  const eventId = 'rc_' + e.id
  if (await alreadyProcessed(eventId)) return json(req, 200, { received: true, duplicate: true })

  const action = rcAction(e, denoEnv('REVENUECAT_ALLOW_SANDBOX') === 'true')
  if (action.kind === 'upsert') {
    const userId = await existingUser(rcUserCandidates(e))
    if (userId) await saveSubscription(userId, action.row, new Date(e.event_timestamp_ms))
    else console.error('revenuecat_webhook_orphan')
  } else if (action.kind === 'transfer') {
    const to = await existingUser(action.to)
    if (to && action.from.length) {
      const { error } = await adminClient().from('subscriptions').update({ user_id: to }).eq('provider', 'revenuecat').in('user_id', action.from)
      if (error) throw new HttpError(503, 'unavailable')
      for (const u of [...action.from, to]) {
        const exists = await existingUser([u])
        if (exists) await refreshTier(exists)
      }
    }
  }
  await markProcessed(eventId, 'revenuecat', e.type)
  return json(req, 200, { received: true })
})
