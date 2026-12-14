// @vitest-environment node
// Droits RGPD : l'export couvre TOUTES les données personnelles ; l'effacement du compte n'en laisse aucune. Liens affiliés en liste blanche.
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { allowedAffiliateUrl, EXPORT_TABLES, NOT_SUBJECT_COLUMNS } from '../functions/_shared/account.ts'
import { A, B, freshDb, rows, service, signUp } from './pgkit'

let db: PGlite
const SEALED = 'BLV1.' + 'A'.repeat(60)

beforeAll(async () => {
  db = await freshDb()
  await signUp(db, A, 'a@test.dev'); await signUp(db, B, 'b@test.dev')
  const q = (sql: string, p: unknown[] = []) => rows(db, service, sql, p)
  for (const t of ['health_sport', 'spiritual_prayers']) await q('INSERT INTO public.user_consents (user_id, consent_type, granted) VALUES ($1, $2, true)', [A, t])
  await q('INSERT INTO public.health_profiles (user_id, weight_kg) VALUES ($1, 70)', [A])
  await q("INSERT INTO public.calm_days (user_id, calm_date) VALUES ($1, '2026-11-01')", [A])
  const [h] = await q("INSERT INTO public.habits (user_id, title) VALUES ($1, 'Prier') RETURNING id", [A]) as { id: string }[]
  await q("INSERT INTO public.habit_logs (user_id, habit_id, completed_date) VALUES ($1, $2, '2026-11-01')", [A, h.id])
  await q("INSERT INTO public.prayers_gratitude (user_id, type, content) VALUES ($1, 'prayer', $2)", [A, SEALED])
  await q("INSERT INTO public.steps_logs (user_id, date, step_count) VALUES ($1, '2026-11-01', 9000)", [A])
  await q("INSERT INTO public.work_schedules (user_id, title, start_time, end_time) VALUES ($1, 'RDV', NOW(), NOW())", [A])
  await q("INSERT INTO public.workout_sessions (user_id, workout_type) VALUES ($1, 'course')", [A])
  await q("INSERT INTO public.subscriptions (user_id, provider, external_id, status) VALUES ($1, 'stripe', 'sub_x', 'active')", [A])
  await q("INSERT INTO public.stories (user_id, media_url) VALUES ($1, $2)", [A, A + '/s.jpg'])
  await q("INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'accepted')", [A, B])
  const [c] = await q('INSERT INTO public.conversations (created_by) VALUES ($1) RETURNING id', [A]) as { id: string }[]
  await q('INSERT INTO public.conversation_members (conversation_id, user_id) VALUES ($1, $2), ($1, $3)', [c.id, A, B])
  await q("INSERT INTO public.messages (conversation_id, sender_id, content) VALUES ($1, $2, 'Bonjour')", [c.id, A])
  const [ch] = await q("INSERT INTO public.challenges (type, title, created_by) VALUES ('streak_7d', 'Défi', $1) RETURNING id", [A]) as { id: string }[]
  await q('INSERT INTO public.challenge_participants (challenge_id, user_id) VALUES ($1, $2), ($1, $3)', [ch.id, A, B])
  await q("INSERT INTO public.moderation_reports (reporter_id, target_type, target_id, reason) VALUES ($1, 'user', $2, 'spam')", [A, B])
  await q("INSERT INTO public.terms_acceptances (user_id, version, documents, adult) VALUES ($1, '2026-12-07', ARRAY['cgu_cgv','confidentialite','ia','rgpd'], true)", [A])
  await q("INSERT INTO public.user_notices (user_id, kind, body) VALUES ($1, 'report_outcome', 'Merci pour votre signalement : il a été examiné.')", [A])
  await q("INSERT INTO public.referrals (referrer_id, referred_id, code) VALUES ($1, $2, 'ABCDEF12')", [A, B])
  const [it] = await q("INSERT INTO public.shopping_items (space, title, image_url, affiliate_url, merchant_name) VALUES ('courses', 'Riz', 'https://x', 'https://www.amazon.fr/dp/1', 'Amazon') RETURNING id") as { id: string }[]
  await q("INSERT INTO public.affiliate_clicks (user_id, shopping_item_id, merchant_name) VALUES ($1, $2, 'Amazon')", [A, it.id])
  await q("INSERT INTO public.ai_usage_logs (user_id, feature) VALUES ($1, 'ai_consult')", [A])
}, 60_000)

const countFor = async (table: string, columns: readonly string[], uid: string) =>
  (await rows<{ n: number }>(db, service, `SELECT count(*)::int AS n FROM public.${table} WHERE ${columns.map(c => `${c} = $1`).join(' OR ')}`, [uid]))[0].n

describe('Export RGPD (portabilité)', () => {
  it('couvre toutes les clés étrangères vers profiles (aucune table personnelle oubliée)', async () => {
    const fks = await rows<{ col: string }>(db, service, `
      SELECT cl.relname || '.' || a.attname AS col
      FROM pg_constraint co
      JOIN pg_class cl ON cl.oid = co.conrelid JOIN pg_namespace n ON n.oid = cl.relnamespace
      JOIN pg_attribute a ON a.attrelid = co.conrelid AND a.attnum = ANY (co.conkey)
      WHERE co.contype = 'f' AND co.confrelid = 'public.profiles'::regclass AND n.nspname = 'public'`)
    const covered = new Set([...EXPORT_TABLES.flatMap(t => t.columns.map(c => t.table + '.' + c)), ...NOT_SUBJECT_COLUMNS])
    expect(fks.map(f => f.col).filter(c => !covered.has(c))).toEqual([])
    expect(EXPORT_TABLES.find(t => t.table === 'profiles')).toBeTruthy()
  })

  it('chaque table exportée contient bien des données de l’utilisateur dans ce jeu d’essai', async () => {
    const empty: string[] = []
    for (const t of EXPORT_TABLES) if ((await countFor(t.table, t.columns, A)) === 0 && !['library_unlocks', 'user_media_progress', 'user_lesson_progress'].includes(t.table)) empty.push(t.table)
    expect(empty).toEqual([])
  })
})

describe('Effacement du compte (droit à l’oubli)', () => {
  it('supprimer le compte Auth efface toutes ses données ; celles de l’autre utilisateur restent', async () => {
    await db.query('DELETE FROM auth.users WHERE id = $1', [A]) // comme auth.admin.deleteUser (rôle interne de Supabase Auth)
    const left: string[] = []
    for (const t of EXPORT_TABLES) if ((await countFor(t.table, t.columns, A)) > 0) left.push(t.table)
    expect(left).toEqual([])
    expect(await rows(db, service, 'SELECT id FROM public.profiles')).toEqual([{ id: B }])
    // Clics affiliés conservés pour la statistique marchand, mais anonymisés.
    expect(await rows(db, service, 'SELECT user_id FROM public.affiliate_clicks')).toEqual([{ user_id: null }])
  })
})

describe('Liens affiliés', () => {
  const hosts = ['amazon.fr', 'awin1.com']
  it.each([
    ['https://www.amazon.fr/dp/B01?tag=believe-21', true],
    ['https://amazon.fr/x', true],
    ['https://www.awin1.com/cread.php?awinmid=1', true],
    ['http://www.amazon.fr/dp/1', false],
    ['https://amazon.fr.evil.com/x', false],
    ['https://evilamazon.fr/x', false],
    ['https://user:pass@amazon.fr/x', false],
    ['javascript:alert(1)', false],
    ['pas une adresse', false],
  ])('%s → %s', (url, ok) => expect(allowedAffiliateUrl(url, hosts) !== null).toBe(ok))
})
