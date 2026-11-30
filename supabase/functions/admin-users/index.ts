// POST /admin-users — actions du Back-Office sur un compte (JWT d'un administrateur requis) : statut Free / Pro / Founder, suspension.
// Ces colonnes sont protégées contre toute écriture cliente (trigger) : elles ne changent qu'ici, côté serveur, et chaque action est journalisée.
import { adminClient, HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { ADMIN_SUB_ID, AdminAction, banDuration } from '../_shared/admin.ts'
import { refreshTier } from '../_shared/subscriptions.ts'

async function requireAdmin(req: Request): Promise<string> {
  const user = await requireUser(req)
  const { data, error } = await adminClient().from('profiles').select('role, is_suspended').eq('id', user.id).single()
  if (error || !data) throw new HttpError(503, 'unavailable')
  if (data.role !== 'admin' || data.is_suspended) throw new HttpError(403, 'forbidden')
  return user.id
}

serve('POST', async req => {
  const adminId = await requireAdmin(req)
  const p = AdminAction.safeParse(await readJson(req, 4096))
  if (!p.success) throw new HttpError(422, 'invalid_payload')
  const a = p.data, db = adminClient()
  const { data: target, error: te } = await db.from('profiles').select('id, subscription_tier, is_suspended').eq('id', a.user_id).maybeSingle()
  if (te) throw new HttpError(503, 'unavailable')
  if (!target) throw new HttpError(404, 'user_not_found')

  if (a.action === 'suspend') {
    if (a.user_id === adminId) throw new HttpError(422, 'cannot_suspend_self')
    const { error } = await db.from('profiles').update({ is_suspended: a.suspended }).eq('id', a.user_id)
    if (error) throw new HttpError(503, 'unavailable')
    const { error: be } = await db.auth.admin.updateUserById(a.user_id, { ban_duration: banDuration(a.suspended) })
    if (be) throw new HttpError(503, 'unavailable')
  } else if (a.tier === 'founder') {
    const { error } = await db.from('profiles').update({ subscription_tier: 'founder', subscription_source: 'admin', subscription_expires_at: null }).eq('id', a.user_id)
    if (error) throw new HttpError(503, 'unavailable')
  } else {
    const end = a.tier === 'pro' && a.days ? new Date(Date.now() + a.days * 86_400_000).toISOString() : null
    const { error } = await db.from('subscriptions').upsert({
      user_id: a.user_id, provider: 'admin', external_id: ADMIN_SUB_ID(a.user_id), product_id: 'admin_grant', store: null,
      status: a.tier === 'pro' ? 'active' : 'canceled', current_period_end: end, cancel_at_period_end: false, environment: 'production', source_event_at: new Date().toISOString(),
    }, { onConflict: 'provider,external_id' })
    if (error) throw new HttpError(503, 'unavailable')
    // Quitter « founder » : on repart du calcul normal (les achats en cours restent pris en compte).
    if (target.subscription_tier === 'founder') {
      const { error: fe } = await db.from('profiles').update({ subscription_tier: 'free', subscription_source: null }).eq('id', a.user_id)
      if (fe) throw new HttpError(503, 'unavailable')
    }
    await refreshTier(a.user_id)
  }

  await db.from('audit_logs').insert({ admin_id: adminId, action: a.action === 'suspend' ? (a.suspended ? 'user_suspended' : 'user_unsuspended') : 'tier_set_' + a.tier, target_table: 'profiles', target_id: a.user_id, metadata_json: a.action === 'set_tier' && a.days ? { days: a.days } : {} })
  const { data: after } = await db.from('profiles').select('subscription_tier, is_suspended').eq('id', a.user_id).single()
  return json(req, 200, { ok: true, user: after })
})
