// Habitudes (lot 3) : suggestions de départ selon l'objectif, Mode « Journée calme » (série gelée), trois rappels quotidiens motivants.
// Fonctions pures : l'heure et l'état sont passés en argument.
import { DH, iso } from '../../lib'
import type { Goal, Role, State } from '../../lib'

/** Deux habitudes suggérées par défaut, selon l'objectif choisi à l'accueil (cahier des charges : « 2 suggestions + personnalisables »). */
export const STARTERS: Record<Goal | 'none', readonly [Role, Role]> = {
  elegance: ['livre', 'creatif'],
  discipline: ['sport', 'apprendre'],
  sport: ['sport', 'pas'],
  spiritualite: ['priere', 'livre'],
  none: ['priere', 'pas'],
}

const DEFAULT_IDS = DH.map((_, i) => 'h' + (i + 1))

/** Vrai pour un état neuf : les habitudes d'origine telles quelles, sans aucune coche ni archive (jamais un utilisateur existant). */
export function isPristine(s: Readonly<State>): boolean {
  return s.habits.length === DH.length && s.habits.every((h, i) => h.id === DEFAULT_IDS[i] && h.n === DH[i][0]) && Object.keys(s.checks).length === 0 && s.archives.length === 0
}

/** À la fin de l'accueil d'un nouvel utilisateur : ne garder que les deux suggestions de son objectif (les autres restent proposées dans « Suggestions »). */
export function applyStarters(s: State, goal: Goal | undefined): boolean {
  if (!isPristine(s)) return false
  const keep = new Set<Role>(STARTERS[goal ?? 'none'])
  s.habits = s.habits.filter(h => h.k !== undefined && keep.has(h.k))
  return true
}

/** Suggestions guidées encore absentes de la liste (ajout sans compter dans la limite des habitudes personnalisées). */
export const missingSuggestions = (s: Readonly<State>): { n: string; c: string; k: Role }[] =>
  DH.filter(([, , k]) => !s.habits.some(h => h.k === k)).map(([n, c, k]) => ({ n, c, k }))

export function addSuggestion(s: State, k: Role): boolean {
  const d = DH.find(x => x[2] === k)
  if (!d || s.habits.some(h => h.k === k)) return false
  const i = DH.indexOf(d)
  const id = s.habits.some(h => h.id === 'h' + (i + 1)) ? 'h' + (i + 1) + 's' + Date.now().toString(36) : 'h' + (i + 1)
  s.habits.push({ id, n: d[0], c: d[1], k })
  return true
}

// ------------------------------------------------------------------ Journée calme
export const isCalm = (s: Readonly<State>, day: string): boolean => (s.calm ?? []).includes(day)

/** Active ou retire la Journée calme du jour donné ; on ne garde que 400 jours d'historique. */
export function toggleCalm(s: State, day: string): boolean {
  const cur = new Set(s.calm ?? [])
  const on = !cur.has(day)
  if (on) cur.add(day); else cur.delete(day)
  s.calm = [...cur].sort().slice(-400)
  return on
}

// ------------------------------------------------------------------ Rappels quotidiens (08:00, 13:00, 20:00)
export const NUDGE_HOURS = [8, 13, 20] as const
/** Un créneau manqué (application fermée) n'est plus rappelé au-delà de 3 h : pas de rafale à la réouverture. */
export const NUDGE_WINDOW_H = 3

export interface NudgeState { on: boolean; last: string | null }

export interface Nudge { slot: string; hour: (typeof NUDGE_HOURS)[number]; title: string; body: string }

/**
 * Rappel à donner maintenant, ou null : rappels activés, pas de Journée calme, créneau atteint depuis moins de 3 h, pas déjà donné.
 * Midi et soir : seulement s'il reste des habitudes à faire (aucun rappel inutile).
 */
export function dueNudge(now: Date, n: NudgeState | undefined, o: { calm: boolean; done: number; total: number }): Nudge | null {
  if (!n?.on || o.calm || o.total === 0) return null
  const day = iso(now), h = now.getHours() + now.getMinutes() / 60
  for (const hour of [...NUDGE_HOURS].reverse()) {
    if (h < hour || h >= hour + NUDGE_WINDOW_H) continue
    const slot = day + '@' + String(hour).padStart(2, '0') // deux chiffres : « @08 » < « @13 » en ordre alphabétique
    if (n.last !== null && n.last >= slot) return null
    if (hour !== 8 && o.done >= o.total) return null
    const left = o.total - o.done
    const text = hour === 8
      ? { title: 'Belle journée qui commence', body: 'Vos ' + o.total + ' habitudes vous attendent. Une première, et l’élan est lancé.' }
      : hour === 13
        ? { title: 'Pause de midi', body: left === 1 ? 'Plus qu’une habitude pour aujourd’hui : vous y êtes presque.' : 'Encore ' + left + ' habitudes : un petit pas maintenant suffit.' }
        : { title: 'Avant de finir la journée', body: 'Il reste ' + left + (left === 1 ? ' habitude' : ' habitudes') + '. Sans pression : chaque geste compte, et la Journée calme existe aussi.' }
    return { slot, hour, ...text }
  }
  return null
}
