// Croissance de la lionne : plus on avance dans Believe, plus elle grandit (lionceau → jeune lionne → lionne → reine couronnée).
// Les points sont calculés à partir des données déjà présentes sur l'appareil (aucun compteur caché, aucun envoi) : rien ne peut être perdu.
import type { State } from '../../lib'

export type Stage = 0 | 1 | 2 | 3
export const STAGES: readonly { min: number; name: string; en: string }[] = [
  { min: 0, name: 'Lionceau', en: 'Cub' },
  { min: 150, name: 'Jeune lionne', en: 'Young lioness' },
  { min: 600, name: 'Lionne', en: 'Lioness' },
  { min: 1500, name: 'Reine', en: 'Queen' },
]

/** Points d'élan : chaque geste régulier compte (habitudes, pas, prières, quiz, lectures, semaines réussies). */
export function xpFrom(s: Readonly<State>): number {
  const checks = Object.values(s.checks).reduce((a, l) => a + l.length, 0)
  const stepDays = Object.values(s.steps).filter(n => n >= 10_000).length
  const prayers = s.prayers.length
  const answered = s.prayers.filter(p => p.a !== null).length
  const quizzes = s.quiz.hist.length
  const books = s.books.filter(b => b.st === 'fini').length
  const goodWeeks = s.archives.filter(a => a.n > 0 && a.rate >= 80).length
  const calmUsed = (s.calm ?? []).length
  return checks * 10 + stepDays * 15 + prayers * 5 + answered * 10 + quizzes * 10 + books * 40 + goodWeeks * 50 + Math.min(calmUsed, 20) * 2
}

export function stageOf(xp: number): Stage {
  let st: Stage = 0
  STAGES.forEach((x, i) => { if (xp >= x.min) st = i as Stage })
  return st
}

/** Progression vers le palier suivant (null à la reine). */
export function nextStep(xp: number): { stage: Stage; next: Stage | null; pct: number; left: number } {
  const stage = stageOf(xp)
  if (stage === 3) return { stage, next: null, pct: 100, left: 0 }
  const from = STAGES[stage].min, to = STAGES[stage + 1].min
  return { stage, next: (stage + 1) as Stage, pct: Math.round(((xp - from) / (to - from)) * 100), left: to - xp }
}
