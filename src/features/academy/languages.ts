// Académie Langues & Vocabulaire : niveaux A1 à C2, répétition espacée (boîtes de Leitner), langues proposées.
import { addD, iso } from '../../lib'
import type { State } from '../../lib'
import type { LangLesson, Word } from './content'

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Level = (typeof LEVELS)[number]

/** Langues : anglais et français au lancement, puis les autres (annoncées sans lien mort). */
export const LANGUAGES: readonly { code: string; label: string; ready: boolean; voice: string }[] = [
  { code: 'en', label: 'Anglais', ready: true, voice: 'en-GB' },
  { code: 'fr', label: 'Français', ready: true, voice: 'fr-FR' },
  { code: 'it', label: 'Italien', ready: false, voice: 'it-IT' },
  { code: 'es', label: 'Espagnol', ready: false, voice: 'es-ES' },
  { code: 'pt', label: 'Portugais', ready: false, voice: 'pt-PT' },
  { code: 'ar', label: 'Arabe', ready: false, voice: 'ar-SA' },
  { code: 'ko', label: 'Coréen', ready: false, voice: 'ko-KR' },
  { code: 'ja', label: 'Japonais', ready: false, voice: 'ja-JP' },
  { code: 'zh', label: 'Mandarin', ready: false, voice: 'zh-CN' },
]

/** Intervalle (jours) avant la prochaine révision, par boîte (1 à 6). */
export const INTERVALS = [0, 1, 3, 7, 16, 35] as const

const plus = (day: string, n: number) => iso(addD(new Date(day + 'T12:00:00'), n))

/** Ajoute les mots d'une leçon aux révisions (ceux déjà présents gardent leur progression). */
export function addWords(s: State, words: readonly Word[], day: string): number {
  const srs = { ...(s.srs ?? {}) }
  let n = 0
  for (const w of words) if (!srs[w.id]) { srs[w.id] = { b: 1, due: day }; n++ }
  s.srs = srs
  return n
}

/** Résultat d'une révision : su → boîte suivante (intervalle plus long) ; à revoir → boîte 1, à revoir aujourd'hui. */
export function review(s: State, wordId: string, knew: boolean, day: string): void {
  const cur = s.srs?.[wordId] ?? { b: 1, due: day }
  const b = knew ? Math.min(6, cur.b + 1) : 1
  s.srs = { ...(s.srs ?? {}), [wordId]: { b, due: knew ? plus(day, INTERVALS[b - 1]) : day } }
}

/** Mots à réviser aujourd'hui, les plus fragiles d'abord. */
export function dueWords(s: Readonly<State>, words: readonly Word[], day: string): Word[] {
  const srs = s.srs ?? {}
  return words.filter(w => srs[w.id] && srs[w.id].due <= day).sort((a, b) => srs[a.id].b - srs[b.id].b)
}

export const lessonsFor = (all: readonly LangLesson[], target: string, level: Level) => all.filter(l => l.language_code === target && l.cefr_level === level)

/** Lecture à voix haute dans la langue étudiée (synthèse de l'appareil, aucun envoi). */
export function speak(text: string, voice: string): boolean {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return false
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = voice; u.rate = 0.9
  speechSynthesis.speak(u)
  return true
}
