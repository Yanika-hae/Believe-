// POST /sync-onboarding-migration — migration idempotente des données locales vers PostgreSQL (JWT requis).
// Toutes les écritures sont faites au nom de l'utilisateur authentifié (user_id imposé par le serveur, jamais lu dans la requête),
// avec ON CONFLICT DO NOTHING : rejouer la migration n'insère rien de plus et n'écrase jamais une donnée existante.
import { adminClient, HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { chunk, MigrationPayload, planMigration, type MigrationResult } from '../_shared/migration.ts'

const MAX_BODY = 4 * 1024 * 1024
const CHUNK = 500

type Table = 'habits' | 'habit_logs' | 'steps_logs' | 'work_schedules' | 'prayers_gratitude' | 'health_profiles'

async function insertIgnore(table: Table, rows: readonly Record<string, unknown>[], onConflict: string): Promise<number> {
  let n = 0
  for (const part of chunk(rows, CHUNK)) {
    const { data, error } = await adminClient().from(table).upsert(part, { onConflict, ignoreDuplicates: true }).select(onConflict.split(',')[0])
    if (error) throw new HttpError(503, 'migration_write_failed')
    n += data?.length ?? 0
  }
  return n
}

serve('POST', async req => {
  const user = await requireUser(req)
  const parsed = MigrationPayload.safeParse(await readJson(req, MAX_BODY))
  if (!parsed.success) return json(req, 422, { ok: false, code: 'invalid_payload', fields: parsed.error.issues.slice(0, 5).map(i => i.path.join('.')) })

  const db = adminClient()
  const [{ data: consents, error: ce }, { data: pro, error: pe }, { data: prof, error: fe }] = await Promise.all([
    db.from('user_consents').select('consent_type').eq('user_id', user.id).eq('granted', true),
    db.rpc('has_pro_access', { p_user: user.id }),
    db.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
  ])
  if (ce || pe || fe) throw new HttpError(503, 'unavailable')

  const tomorrow = new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 10) // tolère les fuseaux en avance sur UTC
  const plan = await planMigration(parsed.data, {
    userId: user.id,
    isPro: pro === true,
    consents: new Set((consents ?? []).map(c => c.consent_type as 'health_sport' | 'body_hair' | 'spiritual_prayers')),
    maxDay: tomorrow,
  })

  // L'ordre respecte les clés étrangères (habitudes avant leur historique).
  const inserted: MigrationResult['inserted'] = {
    habits: await insertIgnore('habits', plan.habits, 'id'),
    habit_logs: await insertIgnore('habit_logs', plan.habit_logs, 'habit_id,completed_date'),
    steps: await insertIgnore('steps_logs', plan.steps, 'user_id,date'),
    work: await insertIgnore('work_schedules', plan.work, 'id'),
    prayers: await insertIgnore('prayers_gratitude', plan.prayers, 'id'),
    health_profile: plan.health_profile ? await insertIgnore('health_profiles', [plan.health_profile], 'user_id') : 0,
  }

  const migrated_at = new Date().toISOString()
  const patch: Record<string, unknown> = { is_migrated: true, migrated_at }
  if (plan.full_name && !prof?.full_name) patch.full_name = plan.full_name // jamais d'écrasement d'un nom déjà renseigné
  const { error: ue } = await db.from('profiles').update(patch).eq('id', user.id)
  if (ue) throw new HttpError(503, 'migration_write_failed')

  const result: MigrationResult = { ok: true, migrated_at, inserted, kept_local: plan.kept_local }
  return json(req, 200, result)
})
