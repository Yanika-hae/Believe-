// Contenus de l'Académie et de la Bibliothèque : source unique src/content/academy.json (aussi insérée en base par la migration 0600).
// Disponibles hors ligne et sans compte ; validés par Zod au chargement.
import { z } from 'zod'
import raw from '../../content/academy.json'

export const Elegance = z.object({ id: z.string().uuid(), category: z.enum(['bienseance', 'art_table', 'vestimentaire', 'soin_corps', 'maquillage']), title: z.string(), content: z.string(), daily_order: z.number().int(), is_premium: z.boolean(),
  /** Étiquettes des produits du shop suggérés avec la leçon (ex. « teint », « levres »). */
  shop_tags: z.array(z.string()).default([]) })
export const Word = z.object({ id: z.string().uuid(), term: z.string(), translation: z.string(), phonetic: z.string().nullable(), context_sentence: z.string().nullable() })
export const LangLesson = z.object({ id: z.string().uuid(), language_code: z.enum(['en', 'fr']), cefr_level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']), title: z.string(), is_premium: z.boolean(), audio_url: z.string().nullable(), content_json: z.object({ intro: z.string() }), words: z.array(Word) })
export const Quote = z.object({ text: z.string().min(1).max(400), source: z.string().min(1).max(160) })
export type Quote = z.infer<typeof Quote>
export const Book = z.object({ id: z.string().uuid(), title: z.string(), author: z.string(),
  /** Domaine ou corps de métier (filtre de la Bibliothèque). */
  domain: z.string().min(2).max(60).default('Culture générale'), summary: z.string(), key_points: z.array(z.string()), takeaways: z.array(z.string()), debate_topics: z.array(z.string()), current_events_link: z.string().nullable(), is_premium: z.boolean(),
  /** Citations des auteurs à retenir. */
  quotes: z.array(Quote).default([]) })
export type Elegance = z.infer<typeof Elegance>
export type Word = z.infer<typeof Word>
export type LangLesson = z.infer<typeof LangLesson>
export type Book = z.infer<typeof Book>

const C = z.object({ elegance: z.array(Elegance), languages: z.array(LangLesson), books: z.array(Book) }).parse(raw)
export const ELEGANCE: readonly Elegance[] = [...C.elegance].sort((a, b) => a.daily_order - b.daily_order)
export const LANG_LESSONS: readonly LangLesson[] = C.languages
export const BOOKS: readonly Book[] = C.books

export const CAT_LABEL: Record<Elegance['category'], string> = { bienseance: 'Bienséance', art_table: 'Art de la table', vestimentaire: 'Art vestimentaire', soin_corps: 'Soin du corps et des cheveux', maquillage: 'Maquillage' }
