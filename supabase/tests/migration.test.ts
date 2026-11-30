// @vitest-environment node
// Migration « stockage local → PostgreSQL » : déterminisme, consentements, idempotence réelle sur PostgreSQL (PGlite).
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { uuidv5 } from '../functions/_shared/uuidv5.ts'
import { MigrationPayload, planMigration, type MigrationContext, type Rows } from '../functions/_shared/migration.ts'
import { A, B, freshDb, rows, service, signUp, user } from './pgkit'

const SEALED = 'BLV1.' + 'A'.repeat(60)
const payload = (): MigrationPayload => ({
  schema_version: 1,
  habits: [
    { local_id: 'h1', title: 'Sport : marche, course ou salle', category: 'Sport', role_key: 'sport', is_custom: false },
    { local_id: 'h2', title: '10 000 pas', category: 'Sport', role_key: 'pas', is_custom: false },
    { local_id: 'hlx3k2a9', title: 'Lire la Bible', category: 'Esprit', role_key: null, is_custom: true },
    { local_id: 'hlx3k2b0', title: 'Méditer', category: null, role_key: null, is_custom: true },
    { local_id: 'hlx3k2b1', title: 'Étirements', category: null, role_key: null, is_custom: true },
    { local_id: 'hlx3k2b2', title: 'Journal', category: null, role_key: null, is_custom: true }, // 4e personnalisée : jamais perdue
  ],
  habit_checks: [
    { local_habit_id: 'h1', date: '2026-11-01' }, { local_habit_id: 'h1', date: '2026-11-02' },
    { local_habit_id: 'hlx3k2a9', date: '2026-11-02' }, { local_habit_id: 'h1', date: '2026-11-02' }, // doublon local
    { local_habit_id: 'supprimee', date: '2026-11-02' }, { local_habit_id: 'h2', date: '2099-01-01' },
  ],
  steps: [{ date: '2026-11-01', count: 9500 }, { date: '2026-11-02', count: 12000 }],
  tasks: [
    { local_id: 'tlx1', title: 'Réunion client', due: '2026-12-01T09:00:00.000Z', done: false, priority: 2 },
    { local_id: 'tlx2', title: 'Idée sans date', due: null, done: false, priority: null },
  ],
  prayers: [{ local_id: 'plx1', type: 'prayer', content: SEALED, created_at: '2026-10-01T08:00:00.000Z', answered_at: null }],
  profile: { full_name: 'Ada' },
  health_profile: { sex: 'F', age: 30, height_cm: 170, weight_kg: 65, start_weight_kg: 71, target_weight_kg: 60, level: 'I' },
})
const ctx = (over: Partial<MigrationContext> = {}): MigrationContext => ({ userId: A, isPro: false, consents: new Set(), maxDay: '2026-11-30', ...over })

describe('UUID v5', () => {
  it('respecte le vecteur de test officiel (espace DNS, « www.example.com »)', async () => {
    expect(await uuidv5('www.example.com', '6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe('2ed6657d-e927-568b-95e1-2665a8aea6a2')
  })
  it('est déterministe et propre à chaque utilisateur', async () => {
    expect(await uuidv5(A + ':habit:h1')).toBe(await uuidv5(A + ':habit:h1'))
    expect(await uuidv5(A + ':habit:h1')).not.toBe(await uuidv5(B + ':habit:h1'))
  })
})

describe('Contrat Zod de la charge utile', () => {
  it('accepte une charge utile valide', () => expect(MigrationPayload.safeParse(payload()).success).toBe(true))
  it.each([
    ['date inexistante', (p: MigrationPayload) => { p.steps[0].date = '2026-02-30' }],
    ['prière en clair', (p: MigrationPayload) => { p.prayers[0].content = 'Seigneur' }],
    ['champ inconnu (user_id forgé)', (p: MigrationPayload) => { (p.habits[0] as Record<string, unknown>).user_id = B }],
    ['identifiant local hostile', (p: MigrationPayload) => { p.habits[0].local_id = '../../x' }],
    ['version inconnue', (p: MigrationPayload) => { (p as { schema_version: number }).schema_version = 2 }],
  ])('refuse : %s', (_, mutate) => {
    const p = payload(); mutate(p)
    expect(MigrationPayload.safeParse(p).success).toBe(false)
  })
})

describe('Planification', () => {
  it('compte local gratuit sans consentement : habitudes et planning migrés, données Art. 9 gardées sur l’appareil', async () => {
    const r = await planMigration(payload(), ctx())
    expect(r.habits).toHaveLength(6)
    expect(r.habit_logs).toHaveLength(3)
    expect(r.steps).toHaveLength(0)
    expect(r.prayers).toHaveLength(0)
    expect(r.health_profile).toBeNull()
    expect(r.work).toHaveLength(1)
    expect(r.kept_local).toEqual({ steps_no_consent: 2, prayers_not_eligible: 1, health_no_consent: 1, tasks_without_date: 1, checks_unknown_habit: 1, future_dates: 1 })
    expect([...r.habits, ...r.habit_logs, ...r.work].every(x => x.user_id === A)).toBe(true)
  })
  it('Pro avec consentements : tout est migré', async () => {
    const r = await planMigration(payload(), ctx({ isPro: true, consents: new Set(['health_sport', 'spiritual_prayers']) }))
    expect(r.steps).toHaveLength(2); expect(r.prayers).toHaveLength(1); expect(r.health_profile).not.toBeNull()
  })
  it('deux exécutions donnent exactement les mêmes identifiants', async () => {
    const a = await planMigration(payload(), ctx()), b = await planMigration(payload(), ctx())
    expect(b.habits.map(h => h.id)).toEqual(a.habits.map(h => h.id))
    expect(b.habit_logs.map(h => h.id)).toEqual(a.habit_logs.map(h => h.id))
  })
})

describe('Idempotence réelle sur PostgreSQL', () => {
  let db: PGlite
  // Reproduit les écritures de l'Edge Function : service_role, ON CONFLICT DO NOTHING, mêmes cibles de conflit.
  const apply = async (r: Rows) => {
    const ins = async (sql: string, list: unknown[][]) => { let n = 0; for (const v of list) n += (await rows(db, service, sql + ' RETURNING 1', v)).length; return n }
    return {
      habits: await ins('INSERT INTO public.habits (id, user_id, title, category, role_key, is_custom) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING', r.habits.map(h => [h.id, h.user_id, h.title, h.category, h.role_key, h.is_custom])),
      logs: await ins('INSERT INTO public.habit_logs (id, user_id, habit_id, completed_date) VALUES ($1,$2,$3,$4) ON CONFLICT (habit_id, completed_date) DO NOTHING', r.habit_logs.map(l => [l.id, l.user_id, l.habit_id, l.completed_date])),
      steps: await ins('INSERT INTO public.steps_logs (id, user_id, date, step_count, source) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id, date) DO NOTHING', r.steps.map(s => [s.id, s.user_id, s.date, s.step_count, s.source])),
      work: await ins('INSERT INTO public.work_schedules (id, user_id, title, start_time, end_time, is_done, priority) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING', r.work.map(w => [w.id, w.user_id, w.title, w.start_time, w.end_time, w.is_done, w.priority])),
      prayers: await ins('INSERT INTO public.prayers_gratitude (id, user_id, type, content, created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', r.prayers.map(p => [p.id, p.user_id, p.type, p.content, p.created_at])),
    }
  }

  beforeAll(async () => {
    db = await freshDb()
    await signUp(db, A, 'a@test.dev')
  }, 60_000)

  it('1er passage : insertion complète (y compris la 4e habitude personnalisée en gratuit)', async () => {
    await rows(db, service, "UPDATE public.profiles SET subscription_tier = 'pro' WHERE id = $1", [A])
    const r = await planMigration(payload(), ctx({ isPro: true, consents: new Set(['health_sport', 'spiritual_prayers']) }))
    expect(await apply(r)).toEqual({ habits: 6, logs: 3, steps: 2, work: 1, prayers: 1 })
  })

  it('2e passage : rien n’est inséré, rien n’est écrasé', async () => {
    await rows(db, user(A), "UPDATE public.habits SET title = 'Titre modifié sur un autre appareil' WHERE role_key = 'sport'")
    const r = await planMigration(payload(), ctx({ isPro: true, consents: new Set(['health_sport', 'spiritual_prayers']) }))
    expect(await apply(r)).toEqual({ habits: 0, logs: 0, steps: 0, work: 0, prayers: 0 })
    const [h] = await rows<{ title: string }>(db, user(A), "SELECT title FROM public.habits WHERE role_key = 'sport'")
    expect(h.title).toBe('Titre modifié sur un autre appareil')
    expect(await rows(db, user(A), 'SELECT id FROM public.habits')).toHaveLength(6)
  })

  it('une coche déjà saisie sur un autre appareil (autre id, même jour) ne crée pas de doublon', async () => {
    const [h] = await rows<{ id: string }>(db, user(A), "SELECT id FROM public.habits WHERE role_key = 'pas'")
    await rows(db, user(A), "INSERT INTO public.habit_logs (user_id, habit_id, completed_date) VALUES ($1, $2, '2026-11-03')", [A, h.id])
    const p = payload(); p.habit_checks.push({ local_habit_id: 'h2', date: '2026-11-03' })
    const r = await planMigration(p, ctx({ isPro: true, consents: new Set(['health_sport', 'spiritual_prayers']) }))
    expect((await apply(r)).logs).toBe(0)
  })
})
