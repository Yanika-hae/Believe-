// Offre gratuite de la Bibliothèque : une fiche par mois, choisie librement dans tous les domaines, puis gardée.
// Chaque jour, des suggestions différentes (une par domaine, qui tournent) aident à choisir.
import type { Book } from '../academy/content'

const dayNumber = (day: string) => Math.floor(Date.parse(day + 'T12:00:00Z') / 86_400_000)
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) }

/** Suggestions du jour : pour chaque domaine, une fiche qui change chaque jour (même résultat toute la journée, sur tous les appareils). */
export function picksOfDay(books: readonly Book[], day: string): Book[] {
  const byDomain = new Map<string, Book[]>()
  for (const b of [...books].sort((a, b) => a.id.localeCompare(b.id))) byDomain.set(b.domain, [...(byDomain.get(b.domain) ?? []), b])
  const n = dayNumber(day)
  return [...byDomain.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'fr'))
    .map(([dom, list]) => list[(n + hash(dom)) % list.length])
}

export type Access = 'open' | 'month' | 'kept' | 'choose' | 'locked'
/**
 * Accès à une fiche pour l'offre gratuite :
 * open = sans restriction (Pro, ou sans compte en ligne) ; month = la fiche choisie ce mois-ci ; kept = choisie un mois précédent ;
 * choose = aucun choix fait ce mois-ci (toutes les fiches sont au choix) ; locked = sinon.
 */
export function accessOf(o: { gated: boolean; id: string; month: string; chosen?: { month: string; id: string }; kept: readonly string[] }): Access {
  if (!o.gated) return 'open'
  if (o.chosen?.month === o.month && o.chosen.id === o.id) return 'month'
  if (o.kept.includes(o.id)) return 'kept'
  if (o.chosen?.month !== o.month) return 'choose'
  return 'locked'
}
