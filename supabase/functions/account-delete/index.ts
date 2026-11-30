// DELETE /account-delete — droit à l'effacement (JWT requis, confirmation explicite dans le corps).
// Ordre : 1) résiliation immédiate des abonnements Web Stripe (sinon le prélèvement continuerait), 2) suppression physique des fichiers Storage,
// 3) suppression du compte Auth, qui efface en cascade toutes les tables (ON DELETE CASCADE / SET NULL).
// Un abonnement iOS / Android ne peut pas être résilié par un serveur tiers : la réponse le signale pour que l'application guide l'utilisateur.
import { z } from 'zod'
import { adminClient, HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { denoEnv } from '../_shared/env.ts'
import { USER_BUCKETS } from '../_shared/account.ts'
import { StripeError, stripeApi } from '../_shared/stripe.ts'

const Body = z.object({ confirm: z.literal('DELETE_MY_ACCOUNT') }).strict()

async function removeFolder(bucket: string, uid: string): Promise<void> {
  const store = adminClient().storage.from(bucket)
  for (let round = 0; round < 50; round++) {
    const { data, error } = await store.list(uid, { limit: 1000 })
    if (error) throw new HttpError(503, 'delete_failed')
    if (!data || data.length === 0) return
    const { error: re } = await store.remove(data.map(f => uid + '/' + f.name))
    if (re) throw new HttpError(503, 'delete_failed')
  }
  throw new HttpError(503, 'delete_failed')
}

serve('DELETE', async req => {
  const user = await requireUser(req)
  if (!Body.safeParse(await readJson(req, 1024)).success) throw new HttpError(422, 'confirmation_required')
  const db = adminClient()

  const { data: subs, error: se } = await db.from('subscriptions').select('provider, external_id, status').eq('user_id', user.id).in('status', ['active', 'trialing', 'past_due'])
  if (se) throw new HttpError(503, 'delete_failed')
  const stripeSubs = (subs ?? []).filter(s => s.provider === 'stripe')
  if (stripeSubs.length) {
    const secretKey = denoEnv('STRIPE_SECRET_KEY')
    if (!secretKey) throw new HttpError(503, 'billing_not_configured')
    for (const s of stripeSubs) {
      try {
        await stripeApi('DELETE', '/v1/subscriptions/' + s.external_id, null, { secretKey, idempotencyKey: 'cancel-' + s.external_id })
      } catch (e) {
        if (!(e instanceof StripeError && e.status === 404)) throw new HttpError(503, 'billing_unavailable') // rien n'est supprimé tant que le prélèvement court
      }
    }
  }
  const storeSubscription = (subs ?? []).some(s => s.provider === 'revenuecat')

  for (const b of USER_BUCKETS) await removeFolder(b, user.id)

  // Trace de sécurité minimale (12 mois au plus) : identifiant technique seulement, aucune donnée de contenu.
  await db.from('audit_logs').insert({ admin_id: null, action: 'account_deleted_by_user', target_table: 'auth.users', target_id: user.id, metadata_json: { store_subscription: storeSubscription } })

  const { error: de } = await db.auth.admin.deleteUser(user.id)
  if (de) throw new HttpError(503, 'delete_failed')
  return json(req, 200, { ok: true, deleted: true, store_subscription_to_cancel: storeSubscription })
})
