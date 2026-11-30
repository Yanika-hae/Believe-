// Offre gratuite de la Bibliothèque : chaque jour, une sélection différente (une fiche par domaine, qui tourne),
// et l'utilisatrice choisit librement sa fiche du jour, quel que soit le domaine. Les fiches choisies sont gardées.
import type { Book } from '../academy/content'

const dayNumber = (day: string) => Math.floor(Date.parse(day + 'T12:00:00Z') / 86_400_000)
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) }

/** Sélection du jour : pour chaque domaine, une fiche qui change chaque jour (même résultat toute la journée, sur tous les appareils). */
export function picksOfDay(books: readonly Book[], day: string): Book[] {
  const byDomain = new Map<string, Book[]>()
  for (const b of [...books].sort((a, b) => a.id.localeCompare(b.id))) byDomain.set(b.domain, [...(byDomain.get(b.domain) ?? []), b])
  const n = dayNumber(day)
  return [...byDomain.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'fr'))
    .map(([dom, list]) => list[(n + hash(dom)) % list.length])
}

export type Access = 'open' | 'today' | 'kept' | 'choose' | 'locked'
/**
 * Accès à une fiche pour l'offre gratuite :
 * open = sans restriction (Pro, ou sans compte en ligne) ; kept = déjà choisie un autre jour ; today = la fiche choisie aujourd'hui ;
 * choose = dans la sélection du jour et aucun choix fait aujourd'hui ; locked = sinon.
 */
export function accessOf(o: { gated: boolean; id: string; day: string; picks: readonly string[]; chosen?: { day: string; id: string }; kept: readonly string[] }): Access {
  if (!o.gated) return 'open'
  if (o.chosen?.day === o.day && o.chosen.id === o.id) return 'today'
  if (o.kept.includes(o.id)) return 'kept'
  if (o.picks.includes(o.id) && o.chosen?.day !== o.day) return 'choose'
  return 'locked'
}
