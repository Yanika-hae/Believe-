// Fiche de lecture à la demande (Believe Pro) : contrat de la requête, schéma de la réponse du modèle, consignes, clé de recherche.
// Aucune citation n'est demandée au modèle : les citations des fiches viennent uniquement de la rédaction (pas de risque d'invention).
import { z } from 'zod'

export const FicheRequest = z.object({ title: z.string().trim().min(2).max(160), author: z.string().trim().min(2).max(120) }).strict()
export const DOMAINS = ['Agriculture et environnement', 'Arts et création', 'Communication et écriture', 'Droit et justice', 'Économie et finance', 'Éducation et enseignement', 'Entrepreneuriat', 'Gastronomie et métiers de bouche', 'Histoire, politique et société', 'Informatique et sciences', 'Littérature', 'Médecine et recherche', 'Philosophie', 'Santé et soins infirmiers', 'Spiritualité', 'Stratégie et management', 'Développement personnel', 'Psychologie', 'Sport', 'Mode et beauté', 'Architecture et artisanat', 'Ingénierie et industrie', 'Culture générale'] as const

const S = (min: number, max: number) => z.string().trim().min(min).max(max)
export const FicheModel = z.object({
  known: z.boolean(),
  title: S(1, 200), author: S(1, 160), domain: z.enum(DOMAINS),
  summary: S(40, 1200),
  key_points: z.array(S(5, 400)).min(3).max(6),
  takeaways: z.array(S(5, 400)).min(2).max(4),
  debate_topics: z.array(S(5, 300)).min(1).max(3),
  current_events_link: S(10, 600),
})
export type FicheModel = z.infer<typeof FicheModel>

/** Schéma JSON imposé au modèle (sous-ensemble OpenAPI). */
export const FICHE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    known: { type: 'boolean' }, title: { type: 'string' }, author: { type: 'string' }, domain: { type: 'string', enum: [...DOMAINS] },
    summary: { type: 'string' }, key_points: { type: 'array', items: { type: 'string' } }, takeaways: { type: 'array', items: { type: 'string' } },
    debate_topics: { type: 'array', items: { type: 'string' } }, current_events_link: { type: 'string' },
  },
  required: ['known', 'title', 'author', 'domain', 'summary', 'key_points', 'takeaways', 'debate_topics', 'current_events_link'],
}

export const FICHE_SYSTEM = [
  'Tu rédiges des fiches de lecture en français pour Believe, une application de croissance personnelle d’éthique chrétienne, ouverte à toutes et à tous.',
  'Style : clair, bienveillant, précis, phrases courtes, sans jargon. Tu respectes l’œuvre et son auteur, même si tu exprimes une nuance.',
  'Si tu ne connais pas ce livre avec certitude, ou s’il n’existe pas, réponds known = false et remplis les autres champs brièvement.',
  'N’invente jamais de faits. Ne cite aucune phrase entre guillemets attribuée à l’auteur : reformule les idées.',
  'Champs : summary = l’essentiel en 3 à 5 phrases ; key_points = 3 à 5 idées clés ; takeaways = 2 à 3 choses à retenir pour la vie ou le métier ;',
  'debate_topics = 1 à 3 questions ouvertes ; current_events_link = en quoi le livre éclaire l’actualité ou un métier aujourd’hui ; domain = le domaine le plus proche dans la liste.',
].join('\n')

/** Clé de recherche normalisée : sans accents, ponctuation ni casse ; « Le Petit Prince » et « le petit prince » donnent la même clé. */
export function lookupKey(title: string, author: string): string {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  return (n(title) + '|' + n(author)).slice(0, 300)
}
