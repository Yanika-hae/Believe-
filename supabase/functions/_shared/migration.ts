// Contrat et planification de la migration « stockage local → PostgreSQL » (/sync-onboarding-migration).
// Module pur (aucune dépendance Deno) : partagé par l'Edge Function, le client et les tests.
// Règles :
//   * idempotence : clés déterministes (UUID v5 de « <user_id>:<type>:<id local> ») et UPSERT … ON CONFLICT DO NOTHING ;
//   * zéro écrasement : une ligne déjà présente côté serveur n'est jamais modifiée ;
//   * zéro perte : rien n'est supprimé du stockage local ; ce qui ne peut pas être migré est compté et reste sur l'appareil ;
//   * données Art. 9 : migrées seulement si le consentement correspondant est accordé en base (prières : en plus Believe Pro, contenu chiffré).
import { z } from 'zod'
import { uuidv5 } from './uuidv5.ts'

export const MIGRATION_SCHEMA_VERSION = 1

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
/** Jour réel AAAA-MM-JJ (le 30 février est refusé). */
export const isRealDay = (s: string): boolean => {
  if (!DAY_RE.test(s)) return false
  const t = Date.parse(s + 'T00:00:00Z')
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s
}
const Day = z.string().refine(isRealDay, 'date AAAA-MM-JJ attendue')
const Stamp = z.string().max(40).refine(s => !Number.isNaN(Date.parse(s)), 'horodatage attendu')
const LocalId = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/)
const RoleKey = z.enum(['sport', 'pas', 'sante', 'apprendre', 'priere', 'cours', 'livre', 'creatif'])

export const MigrationPayload = z.object({
  schema_version: z.literal(MIGRATION_SCHEMA_VERSION),
  habits: z.array(z.object({
    local_id: LocalId,
    title: z.string().trim().min(1).max(120),
    category: z.string().max(40).nullable(),
    role_key: RoleKey.nullable(),
    is_custom: z.boolean(),
  }).strict()).max(200),
  habit_checks: z.array(z.object({ local_habit_id: LocalId, date: Day }).strict()).max(50_000),
  steps: z.array(z.object({ date: Day, count: z.number().int().min(0).max(200_000) }).strict()).max(5_000),
  tasks: z.array(z.object({
    local_id: LocalId,
    title: z.string().trim().min(1).max(200),
    due: Stamp.nullable(),
    done: z.boolean(),
    priority: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable(),
  }).strict()).max(5_000),
  prayers: z.array(z.object({
    local_id: LocalId,
    type: z.enum(['prayer', 'gratitude']),
    // Toujours chiffré par l'appareil (enveloppe « BLV1. ») : le serveur ne reçoit jamais le texte d'une prière.
    content: z.string().startsWith('BLV1.').max(20_000),
    created_at: Stamp,
    answered_at: Stamp.nullable(),
  }).strict()).max(1_000),
  profile: z.object({ full_name: z.string().trim().min(1).max(120).nullable() }).strict(),
  health_profile: z.object({
    sex: z.enum(['F', 'M']).nullable(),
    age: z.number().int().min(10).max(120).nullable(),
    height_cm: z.number().min(80).max(250).nullable(),
    weight_kg: z.number().min(25).max(350).nullable(),
    start_weight_kg: z.number().min(25).max(350).nullable(),
    target_weight_kg: z.number().min(25).max(350).nullable(),
    level: z.enum(['S', 'I', 'A']).nullable(),
  }).strict().nullable(),
}).strict()
export type MigrationPayload = z.infer<typeof MigrationPayload>

export const MigrationResult = z.object({
  ok: z.literal(true),
  migrated_at: z.string(),
  inserted: z.object({ habits: z.number(), habit_logs: z.number(), steps: z.number(), work: z.number(), prayers: z.number(), health_profile: z.number() }),
  kept_local: z.object({ steps_no_consent: z.number(), prayers_not_eligible: z.number(), health_no_consent: z.number(), tasks_without_date: z.number(), checks_unknown_habit: z.number(), future_dates: z.number() }),
}).strict()
export type MigrationResult = z.infer<typeof MigrationResult>

export interface MigrationContext {
  userId: string
  isPro: boolean
  consents: ReadonlySet<'health_sport' | 'body_hair' | 'spiritual_prayers'>
  /** Dernier jour accepté (évite les dates futures saisies par erreur ou forgées). */
  maxDay: string
}

export interface Rows {
  habits: { id: string; user_id: string; title: string; category: string | null; role_key: string | null; is_custom: boolean }[]
  habit_logs: { id: string; user_id: string; habit_id: string; completed_date: string; status: 'completed' }[]
  steps: { id: string; user_id: string; date: string; step_count: number; source: 'manual' | 'auto' }[]
  work: { id: string; user_id: string; title: string; start_time: string; end_time: string; is_done: boolean; priority: number | null; category: string }[]
  prayers: { id: string; user_id: string; type: 'prayer' | 'gratitude'; content: string; created_at: string; answered_at: string | null; is_hidden: boolean }[]
  health_profile: { user_id: string; sex: string | null; age: number | null; height_cm: number | null; weight_kg: number | null; start_weight_kg: number | null; target_weight_kg: number | null; level: string | null } | null
  full_name: string | null
  kept_local: MigrationResult['kept_local']
}

const key = (ctx: MigrationContext, kind: string, local: string) => uuidv5(`${ctx.userId}:${kind}:${local}`)

/** Transforme la charge utile validée en lignes prêtes à insérer (toujours au nom de ctx.userId, jamais d'un identifiant fourni par le client). */
export async function planMigration(p: MigrationPayload, ctx: MigrationContext): Promise<Rows> {
  const kept: Rows['kept_local'] = { steps_no_consent: 0, prayers_not_eligible: 0, health_no_consent: 0, tasks_without_date: 0, checks_unknown_habit: 0, future_dates: 0 }
  const uid = ctx.userId

  const habitIds = new Map<string, string>()
  const habits: Rows['habits'] = []
  for (const h of p.habits) {
    if (habitIds.has(h.local_id)) continue
    const id = await key(ctx, 'habit', h.local_id)
    habitIds.set(h.local_id, id)
    habits.push({ id, user_id: uid, title: h.title, category: h.category, role_key: h.role_key, is_custom: h.is_custom })
  }

  const seenLogs = new Set<string>()
  const habit_logs: Rows['habit_logs'] = []
  for (const c of p.habit_checks) {
    const hid = habitIds.get(c.local_habit_id)
    if (!hid) { kept.checks_unknown_habit++; continue }
    if (c.date > ctx.maxDay) { kept.future_dates++; continue }
    const k = hid + c.date
    if (seenLogs.has(k)) continue
    seenLogs.add(k)
    habit_logs.push({ id: await key(ctx, 'habit_log', c.local_habit_id + ':' + c.date), user_id: uid, habit_id: hid, completed_date: c.date, status: 'completed' })
  }

  const steps: Rows['steps'] = []
  const seenDays = new Set<string>()
  const health = ctx.consents.has('health_sport')
  for (const s of p.steps) {
    if (!health) { kept.steps_no_consent++; continue }
    if (s.date > ctx.maxDay) { kept.future_dates++; continue }
    if (seenDays.has(s.date)) continue
    seenDays.add(s.date)
    steps.push({ id: await key(ctx, 'steps', s.date), user_id: uid, date: s.date, step_count: s.count, source: 'manual' })
  }

  const work: Rows['work'] = []
  for (const t of p.tasks) {
    if (!t.due) { kept.tasks_without_date++; continue }
    const at = new Date(t.due).toISOString()
    work.push({ id: await key(ctx, 'task', t.local_id), user_id: uid, title: t.title, start_time: at, end_time: at, is_done: t.done, priority: t.priority, category: 'work' })
  }

  const prayers: Rows['prayers'] = []
  const prayersOk = ctx.isPro && ctx.consents.has('spiritual_prayers')
  for (const r of p.prayers) {
    if (!prayersOk) { kept.prayers_not_eligible++; continue }
    prayers.push({
      id: await key(ctx, 'prayer', r.local_id), user_id: uid, type: r.type, content: r.content,
      created_at: new Date(r.created_at).toISOString(), answered_at: r.answered_at ? new Date(r.answered_at).toISOString() : null, is_hidden: false,
    })
  }

  let health_profile: Rows['health_profile'] = null
  if (p.health_profile) {
    if (health) health_profile = { user_id: uid, ...p.health_profile }
    else kept.health_no_consent++
  }

  return { habits, habit_logs, steps, work, prayers, health_profile, full_name: p.profile.full_name, kept_local: kept }
}

export const chunk = <T>(xs: readonly T[], n: number): T[][] => {
  const out: T[][] = []
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n))
  return out
}
