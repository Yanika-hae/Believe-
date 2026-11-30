// Podomètre (lot 3) : saisie manuelle de secours, historique (7 jours en gratuit, complet en Pro) et statistiques mensuelles.
// La lecture native (Apple Santé / Health Connect) s'ajoute au lot 5 avec la configuration Capacitor ; elle écrit dans le même champ `steps`.
import { addD, iso, markHabit } from '../../lib'
import type { State } from '../../lib'

export const STEP_GOAL = 10_000
export const FREE_HISTORY_DAYS = 7

/** Enregistre le nombre de pas d'un jour (remplace la valeur) ; 10 000 pas ou plus valident l'habitude « 10 000 pas ». */
export function setSteps(s: State, day: string, n: number): boolean {
  if (!Number.isInteger(n) || n < 0 || n > 200_000) return false
  s.steps[day] = n
  if (n >= STEP_GOAL) markHabit(s, 'pas', day)
  return true
}

/** Les `days` derniers jours (le plus ancien d'abord), jours sans saisie compris (null). */
export function lastDays(s: Readonly<State>, days: number, now = new Date()): { day: string; n: number | null }[] {
  return Array.from({ length: days }, (_, i) => { const d = iso(addD(now, i - days + 1)); return { day: d, n: s.steps[d] ?? null } })
}

/** Moyenne quotidienne, total et jours à l'objectif, par mois (les plus récents d'abord), sur les jours saisis. */
export function monthly(s: Readonly<State>): { month: string; avg: number; total: number; goalDays: number; days: number }[] {
  const by = new Map<string, number[]>()
  for (const [d, n] of Object.entries(s.steps)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Number.isFinite(n)) continue
    const m = d.slice(0, 7)
    by.set(m, [...(by.get(m) ?? []), n])
  }
  return [...by.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([month, l]) => {
    const total = l.reduce((a, x) => a + x, 0)
    return { month, avg: Math.round(total / l.length), total, goalDays: l.filter(x => x >= STEP_GOAL).length, days: l.length }
  })
}
