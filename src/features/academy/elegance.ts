// Académie Élégance & Soins : une leçon par jour, la suivante se débloque le lendemain de la précédente (cahier des charges, Phase 2 §2).
import { addD, iso } from '../../lib'
import type { State } from '../../lib'
import type { Elegance } from './content'

export type DayLesson =
  | { status: 'todo'; lesson: Elegance; index: number }
  | { status: 'done_today'; lesson: Elegance; index: number; next: Elegance | null }
  | { status: 'all_done'; lesson: null; index: number }

/** Leçon du jour : la première non terminée ; si une leçon a été terminée aujourd'hui, elle reste affichée jusqu'à demain. */
export function lessonOfDay(lessons: readonly Elegance[], done: Readonly<Record<string, string>>, day: string): DayLesson {
  const today = lessons.find(l => done[l.id] === day)
  const firstTodo = lessons.findIndex(l => !done[l.id])
  if (today) {
    const i = lessons.indexOf(today)
    return { status: 'done_today', lesson: today, index: i, next: firstTodo >= 0 ? lessons[firstTodo] : null }
  }
  if (firstTodo < 0) return { status: 'all_done', lesson: null, index: lessons.length }
  return { status: 'todo', lesson: lessons[firstTodo], index: firstTodo }
}

export function completeLesson(s: State, id: string, day: string): void {
  s.eleg = { done: { ...(s.eleg?.done ?? {}), [id]: day } }
}

/** Date de déblocage de la leçon suivante (lendemain, minuit, heure de l'appareil). */
export const nextUnlock = (day: string): string => { const d = addD(new Date(day + 'T12:00:00'), 1); return iso(d) + 'T00:00:00' }

// ------------------------------------------------------------------ Profil soin (facultatif, consentement « corps et cheveux »)
export type BodyHair = NonNullable<State['bodyHair']>
export const SKIN: Record<BodyHair['skin'], string> = { normale: 'Normale', seche: 'Sèche', mixte: 'Mixte', grasse: 'Grasse', sensible: 'Sensible' }
export const HAIR: Record<BodyHair['hair'], string> = { raides: 'Raides', ondules: 'Ondulés', boucles: 'Bouclés', crepus: 'Crépus' }
export const GOAL: Record<BodyHair['goal'], string> = { eclat: 'Éclat', hydratation: 'Hydratation', pousse: 'Pousse et force', simplicite: 'Routine simple' }

/** Conseil personnalisé ajouté aux leçons « soin » selon le profil (jamais d'avis médical). */
export function careTip(p: BodyHair | undefined): string | null {
  if (!p) return null
  const hair: Record<BodyHair['hair'], string> = {
    raides: 'cheveux raides : un shampoing doux et un après-shampoing léger sur les pointes suffisent.',
    ondules: 'cheveux ondulés : séchez en pressant avec une serviette en coton plutôt qu’en frottant.',
    boucles: 'cheveux bouclés : démêlez sur cheveux humides avec un soin, et dormez sur une taie en satin.',
    crepus: 'cheveux crépus : hydratez souvent, scellez avec une huile légère et protégez les longueurs la nuit.',
  }
  const skin: Record<BodyHair['skin'], string> = {
    normale: 'peau normale : gardez une routine courte et régulière.', seche: 'peau sèche : privilégiez une crème riche le soir.',
    mixte: 'peau mixte : une texture légère, plus nourrissante sur les zones sèches.', grasse: 'peau grasse : un nettoyant doux, jamais décapant, et une crème légère.',
    sensible: 'peau sensible : peu de produits, sans parfum, et testez chaque nouveauté sur une petite zone.',
  }
  return 'Pour vous, ' + hair[p.hair] + ' Et pour votre ' + skin[p.skin]
}
