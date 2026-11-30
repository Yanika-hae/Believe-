// Construit la charge utile de /sync-onboarding-migration à partir de l'état local, SANS jamais le modifier.
// Les éléments qui ne respectent pas le contrat (identifiant inhabituel, date invalide…) sont écartés un par un et comptés :
// ils restent intacts sur l'appareil.
import { MigrationPayload, MIGRATION_SCHEMA_VERSION, isRealDay } from '../../../supabase/functions/_shared/migration.ts'
import type { State } from '../../lib'

export interface BuildOptions {
  /**
   * Chiffre le texte d'une prière (enveloppe « BLV1. ») avec la clé du coffre de l'appareil.
   * Absent ou renvoyant null : les prières ne quittent pas l'appareil (gratuit, pas de coffre, coffre verrouillé).
   */
  sealPrayer?: (plain: string, localId: string) => string | null
  /** Inclure le profil santé (âge, taille, poids) : seulement si le consentement health_sport est accordé. */
  includeHealth: boolean
}

export interface Built { payload: MigrationPayload; skipped: number }

const LOCAL_ID = /^[A-Za-z0-9_-]{1,64}$/
const clip = (s: string, n: number) => Array.from(s.trim()).slice(0, n).join('')
const toIso = (s: string): string | null => { const t = Date.parse(s); return Number.isNaN(t) ? null : new Date(t).toISOString() }

export function buildMigrationPayload(s: Readonly<State>, opt: BuildOptions): Built {
  let skipped = 0
  const habits: MigrationPayload['habits'] = []
  const known = new Set<string>()
  for (const h of s.habits) {
    const title = clip(h.n, 120)
    if (!LOCAL_ID.test(h.id) || !title) { skipped++; continue }
    known.add(h.id)
    habits.push({ local_id: h.id, title, category: h.c ? clip(h.c, 40) : null, role_key: h.k ?? null, is_custom: !h.k })
  }

  const habit_checks: MigrationPayload['habit_checks'] = []
  for (const [date, ids] of Object.entries(s.checks)) {
    if (!isRealDay(date)) { skipped += ids.length; continue }
    for (const id of ids) {
      if (known.has(id)) habit_checks.push({ local_habit_id: id, date })
      else skipped++
    }
  }

  const steps: MigrationPayload['steps'] = []
  for (const [date, n] of Object.entries(s.steps)) {
    if (isRealDay(date) && Number.isFinite(n) && n >= 0 && n <= 200_000) steps.push({ date, count: Math.round(n) })
    else skipped++
  }

  const tasks: MigrationPayload['tasks'] = []
  for (const t of s.tasks) {
    const title = clip(t.t, 200)
    if (!LOCAL_ID.test(t.id) || !title) { skipped++; continue }
    // L'échéance locale (« AAAA-MM-JJTHH:mm », heure de l'appareil) est convertie ici en instant UTC.
    tasks.push({ local_id: t.id, title, due: t.due ? toIso(t.due) : null, done: t.done, priority: t.p ?? null })
  }

  const prayers: MigrationPayload['prayers'] = []
  if (opt.sealPrayer) {
    for (const p of s.prayers) {
      const created = toIso(p.c)
      const sealed = LOCAL_ID.test(p.id) && created ? opt.sealPrayer(p.t, p.id) : null
      if (!sealed || !created) { skipped++; continue }
      prayers.push({ local_id: p.id, type: p.k === 'g' ? 'gratitude' : 'prayer', content: sealed, created_at: created, answered_at: p.a ? toIso(p.a) : null })
    }
  }

  const pr = s.profile
  const health_profile: MigrationPayload['health_profile'] = opt.includeHealth && pr ? {
    sex: pr.sx,
    age: Number.isInteger(pr.age) && pr.age >= 10 && pr.age <= 120 ? pr.age : null,
    height_cm: pr.h >= 80 && pr.h <= 250 ? pr.h : null,
    weight_kg: pr.w >= 25 && pr.w <= 350 ? pr.w : null,
    start_weight_kg: pr.ws >= 25 && pr.ws <= 350 ? pr.ws : null,
    target_weight_kg: pr.t >= 25 && pr.t <= 350 ? pr.t : null,
    level: pr.lv ?? null,
  } : null

  const payload: MigrationPayload = {
    schema_version: MIGRATION_SCHEMA_VERSION,
    habits, habit_checks, steps, tasks, prayers,
    profile: { full_name: pr?.name.trim() ? clip(pr.name, 120) : null },
    health_profile,
  }
  // Contrôle final avec le contrat partagé : en cas d'écart, on ne transmet rien plutôt qu'une donnée douteuse.
  const ok = MigrationPayload.safeParse(payload)
  if (!ok.success) throw new Error('Charge utile de migration invalide : ' + ok.error.issues[0]?.path.join('.'))
  return { payload: ok.data, skipped }
}
