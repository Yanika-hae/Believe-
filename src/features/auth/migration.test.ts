// Migration côté client : aucune modification ni suppression des données locales, respect du verrouillage, idempotence du déclenchement.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEF, KEY } from '../../lib'
import type { State } from '../../lib'
import { buildMigrationPayload } from './migrationPayload'
import { migratedKey, runOnboardingMigration } from './migration'
import { setLocalConsent } from './consents'

const UID = '00000000-0000-4000-8000-0000000000aa'
const seeded = (): State => {
  const s = DEF()
  s.habits.push({ id: 'hlx3k2a9', n: 'Lire la Bible', c: 'Esprit' })
  s.checks = { '2026-11-01': ['h1', 'hlx3k2a9'], '2026-11-02': ['h1', 'disparue'], 'pas-une-date': ['h1'] }
  s.steps = { '2026-11-01': 9500.4 }
  s.tasks = [{ id: 'tlx1', t: 'Réunion', imp: true, due: '2026-12-01T09:00', done: false, p: 2 }, { id: 'tlx2', t: 'Sans date', imp: false, due: null, done: false, p: null }]
  s.prayers = [{ id: 'plx1', t: 'Pour ma famille', c: '2026-10-01', a: null }]
  s.profile = { g: 'F', name: 'Ada', age: 30, h: 170, w: 65, t: 60, ws: 71, lv: 'I', sx: 'F' }
  s.notes = [{ id: 'n1', cat: 'Rêves', t: 'Intime', b: 'texte', c: '2026-10-01T08:00:00.000Z', u: '2026-10-01T08:00:00.000Z' }]
  return s
}
const okResult = { ok: true, migrated_at: '2026-11-30T10:00:00.000Z', inserted: { habits: 9, habit_logs: 3, steps: 0, work: 1, prayers: 0, health_profile: 0 }, kept_local: { steps_no_consent: 1, prayers_not_eligible: 0, health_no_consent: 0, tasks_without_date: 1, checks_unknown_habit: 0, future_dates: 0 } }
const fakeClient = (invoke: (name: string, opts: { body: unknown }) => Promise<{ data: unknown; error: unknown }>) => ({ functions: { invoke: vi.fn(invoke) } }) as unknown as SupabaseClient & { functions: { invoke: ReturnType<typeof vi.fn> } }

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('Charge utile construite depuis l’état local', () => {
  it('convertit habitudes, coches, pas et tâches ; écarte (sans les supprimer) les éléments invalides', () => {
    const s = seeded(), copy = JSON.parse(JSON.stringify(s))
    const { payload, skipped } = buildMigrationPayload(s, { includeHealth: false })
    expect(payload.habits).toHaveLength(9)
    expect(payload.habits.find(h => h.local_id === 'hlx3k2a9')).toMatchObject({ is_custom: true, role_key: null })
    expect(payload.habits.find(h => h.local_id === 'h1')).toMatchObject({ is_custom: false, role_key: 'sport' })
    expect(payload.habit_checks).toEqual([{ local_habit_id: 'h1', date: '2026-11-01' }, { local_habit_id: 'hlx3k2a9', date: '2026-11-01' }, { local_habit_id: 'h1', date: '2026-11-02' }])
    expect(payload.steps).toEqual([{ date: '2026-11-01', count: 9500 }])
    expect(payload.tasks[0].due).toBe(new Date('2026-12-01T09:00').toISOString()) // heure locale de l'appareil convertie en UTC
    expect(skipped).toBe(2) // coche d'une habitude supprimée + clé qui n'est pas une date
    expect(s).toEqual(copy) // l'état n'est jamais modifié
  })

  it('prières : jamais envoyées sans chiffrement ; seulement le texte chiffré quand un coffre est disponible', () => {
    expect(buildMigrationPayload(seeded(), { includeHealth: false }).payload.prayers).toEqual([])
    const p = buildMigrationPayload(seeded(), { includeHealth: false, sealPrayer: (t, id) => 'BLV1.' + btoa(id + t.length) }).payload.prayers
    expect(p).toHaveLength(1); expect(p[0].content.startsWith('BLV1.')).toBe(true); expect(JSON.stringify(p)).not.toContain('famille')
  })

  it('profil santé seulement avec le consentement ; notes et données hors cahier des charges jamais incluses', () => {
    const s = seeded()
    expect(buildMigrationPayload(s, { includeHealth: false }).payload.health_profile).toBeNull()
    expect(buildMigrationPayload(s, { includeHealth: true }).payload.health_profile).toMatchObject({ sex: 'F', weight_kg: 65, target_weight_kg: 60 })
    const all = JSON.stringify(buildMigrationPayload(s, { includeHealth: true }).payload)
    expect(all).not.toContain('Intime')
  })
})

describe('Déclenchement de la migration', () => {
  it('application verrouillée : rien n’est lu ni envoyé', async () => {
    const sb = fakeClient(async () => ({ data: okResult, error: null }))
    expect(await runOnboardingMigration(sb, UID, seeded(), { locked: true, includeHealth: false })).toEqual({ kind: 'locked' })
    expect(sb.functions.invoke).not.toHaveBeenCalled()
  })

  it('succès : marqueur enregistré, données locales intactes ; second appel sans nouvel envoi', async () => {
    const s = seeded()
    localStorage.setItem(KEY, JSON.stringify(s)); const before = localStorage.getItem(KEY)
    const sb = fakeClient(async () => ({ data: okResult, error: null }))
    const out = await runOnboardingMigration(sb, UID, s, { locked: false, includeHealth: false })
    expect(out.kind).toBe('done')
    expect(sb.functions.invoke).toHaveBeenCalledWith('sync-onboarding-migration', expect.objectContaining({ body: expect.objectContaining({ schema_version: 1 }) }))
    expect(localStorage.getItem(migratedKey(UID))).toContain('2026-11-30')
    expect(localStorage.getItem(KEY)).toBe(before)
    expect(await runOnboardingMigration(sb, UID, s, { locked: false, includeHealth: false })).toEqual({ kind: 'already' })
    expect(sb.functions.invoke).toHaveBeenCalledTimes(1)
  })

  it('échec réseau ou réponse inattendue : aucun marqueur, nouvelle tentative possible', async () => {
    const net = fakeClient(async () => ({ data: null, error: { message: 'Failed to fetch' } }))
    expect((await runOnboardingMigration(net, UID, seeded(), { locked: false, includeHealth: false })).kind).toBe('offline')
    const bad = fakeClient(async () => ({ data: { ok: true }, error: null }))
    expect(await runOnboardingMigration(bad, UID, seeded(), { locked: false, includeHealth: false })).toEqual({ kind: 'error', code: 'bad_response' })
    const http = fakeClient(async () => ({ data: null, error: { context: { status: 422 } } }))
    expect(await runOnboardingMigration(http, UID, seeded(), { locked: false, includeHealth: false })).toEqual({ kind: 'error', code: 'http_422' })
    expect(localStorage.getItem(migratedKey(UID))).toBeNull()
  })

  it('consentement local horodaté avec la version du texte', () => {
    const s = DEF(); setLocalConsent(s, 'health_sport', true, new Date('2026-11-30T10:00:00Z'))
    expect(s.art9).toEqual({ health_sport: { g: true, at: '2026-11-30T10:00:00.000Z', v: '1.0' } })
  })
})
