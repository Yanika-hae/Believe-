// POST /maintenance — tâche planifiée (pg_cron, toutes les heures), protégée par le secret MAINTENANCE_SECRET (en-tête x-maintenance-key).
// 1) Purge PHYSIQUE des stories expirées : lignes supprimées en base ET fichiers effacés du stockage.
// 2) Comptes inactifs depuis 3 ans : notice d'avertissement 30 jours avant, puis suppression complète (fichiers + compte, cascade).
//    Un compte avec un abonnement en cours n'est jamais supprimé automatiquement.
import { adminClient, HttpError, json, serve } from '../_shared/http.ts'
import { denoEnv } from '../_shared/env.ts'
import { USER_BUCKETS } from '../_shared/account.ts'
import { sameSecret } from '../_shared/moderation.ts'

async function removeFolder(bucket: string, uid: string): Promise<void> {
  const store = adminClient().storage.from(bucket)
  for (let round = 0; round < 50; round++) {
    const { data } = await store.list(uid, { limit: 1000 })
    if (!data || data.length === 0) return
    await store.remove(data.map(f => uid + '/' + f.name))
  }
}

serve('POST', async req => {
  if (!sameSecret(req.headers.get('x-maintenance-key'), denoEnv('MAINTENANCE_SECRET'))) throw new HttpError(401, 'unauthorized')
  const db = adminClient()

  const { data: expired, error } = await db.rpc('purge_expired_stories')
  if (error) throw new HttpError(503, 'unavailable')
  const paths = ((expired ?? []) as { media_url: string }[]).map(r => r.media_url)
  for (let i = 0; i < paths.length; i += 100) await db.storage.from('stories-media').remove(paths.slice(i, i + 100))

  const { data: inactive, error: ie } = await db.rpc('inactive_accounts')
  if (ie) throw new HttpError(503, 'unavailable')
  let warned = 0, deleted = 0
  for (const a of (inactive ?? []) as { user_id: string; action: 'warn' | 'delete' }[]) {
    if (a.action === 'warn') {
      await db.from('user_notices').insert({ user_id: a.user_id, kind: 'inactivity_warning', body: 'Ton compte Believe n’a pas été utilisé depuis bientôt 3 ans. Sans connexion dans les 30 jours, il sera supprimé avec toutes ses données. Il suffit d’ouvrir l’application pour le garder.' })
      warned++
      continue
    }
    const { data: subs } = await db.from('subscriptions').select('id').eq('user_id', a.user_id).in('status', ['active', 'trialing', 'past_due']).limit(1)
    if (subs && subs.length) continue
    for (const b of USER_BUCKETS) await removeFolder(b, a.user_id)
    await db.from('audit_logs').insert({ admin_id: null, action: 'account_deleted_inactivity', target_table: 'auth.users', target_id: a.user_id, metadata_json: {} })
    const { error: de } = await db.auth.admin.deleteUser(a.user_id)
    if (!de) deleted++
  }
  return json(req, 200, { ok: true, stories_purged: paths.length, warned, deleted })
})
