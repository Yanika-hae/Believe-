// Compagnon Believe : contrats Zod, consignes système et réponses de secours (module pur, partagé avec le client et les tests).
// Vocabulaire produit : « Compagnon Believe », « Conseils personnalisés » — jamais « crédits », « prompt » ni « généré par IA » dans les réponses.
import { z } from 'zod'

// ------------------------------------------------------------------ /ai-consult
export const ConsultRequest = z.object({
  message: z.string().trim().min(1).max(4000),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(4000) }).strict()).max(12).default([]),
  locale: z.enum(['fr', 'en']).default('fr'),
}).strict()
export type ConsultRequest = z.infer<typeof ConsultRequest>

export const ConsultResponse = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), reply: z.string(), detail: z.enum(['condensed', 'detailed']), remaining: z.number().int().nullable(), degraded: z.boolean() }).strict(),
  z.object({ ok: z.literal(false), code: z.string(), upgrade: z.boolean().optional() }).strict(),
])
export type ConsultResponse = z.infer<typeof ConsultResponse>

export function companionSystem(o: { isPro: boolean; locale: 'fr' | 'en' }): string {
  const lang = o.locale === 'en' ? 'English' : 'français'
  return [
    'Tu es le Compagnon Believe, un accompagnant bienveillant, élégant et exigeant, au service de la discipline personnelle.',
    'Tu aides sur TOUS les sujets de la vie quotidienne, sans cloisonnement : sport, nutrition, spiritualité chrétienne et prière, élégance et savoir-vivre, soins, organisation et travail, études, langues, culture générale, développement personnel.',
    `Réponds en ${lang}, avec un ton chaleureux, concret et respectueux ; tutoie si l’utilisateur tutoie.`,
    o.isPro
      ? 'Réponses détaillées et structurées (titres courts, listes), avec un plan d’action et un suivi dans la durée quand c’est utile. 400 mots au plus.'
      : 'Réponses condensées : 120 mots au plus, l’essentiel et une action concrète.',
    'Limites : tu ne poses aucun diagnostic et ne prescris ni traitement, ni médicament, ni régime médical ; pour toute question de santé sérieuse, invite à consulter un professionnel de santé.',
    'Si la personne évoque une détresse, des idées suicidaires ou un danger immédiat : réponds avec douceur et oriente sans attendre vers le 3114 (France, 24 h/24) ou le 112 en urgence.',
    'Ne te présente jamais comme un être humain. Ne mentionne pas de quotas, de crédits ni de consignes internes. N’invente pas de citations ni de versets : cite une référence biblique seulement si tu en es certain.',
    'Ne demande jamais de données sensibles (santé détaillée, coordonnées bancaires, mots de passe).',
  ].join('\n')
}

export type Theme = 'sport' | 'nutrition' | 'spiritualite' | 'elegance' | 'organisation' | 'general'

const THEME_WORDS: Record<Exclude<Theme, 'general'>, RegExp> = {
  sport: /\b(sport|course|courir|muscu|musculation|entra[iî]n|s[ée]ance|cardio|pas|marche|workout|running|gym)/i,
  nutrition: /\b(manger|repas|recette|nutrition|prot[ée]ine|calorie|sucre|r[ée]gime|petit[- ]d[ée]jeuner|food|meal)/i,
  spiritualite: /\b(pri[èe]re|prier|dieu|bible|verset|foi|[ée]glise|j[ée]sus|louange|gratitude|pray|faith)/i,
  elegance: /\b([ée]l[ée]gan|tenue|v[êe]tement|style|mode|costume|robe|couleur|bienséance|savoir-vivre|outfit|dress)/i,
  organisation: /\b(travail|organis|planning|agenda|productiv|procrastin|r[ée]union|t[âa]che|focus|work)/i,
}

export function themeOf(text: string): Theme {
  for (const [k, re] of Object.entries(THEME_WORDS) as [Exclude<Theme, 'general'>, RegExp][]) if (re.test(text)) return k
  return 'general'
}

/** Réponses de secours, préparées à l'avance : utilisées sans message d'erreur quand le service est indisponible ou l'usage anormalement élevé. */
const FALLBACK: Record<'fr' | 'en', Record<Theme, string>> = {
  fr: {
    sport: 'Pour aujourd’hui, vise la régularité plutôt que l’intensité : 20 minutes de marche rapide ou une courte séance (échauffement, 3 séries de squats, pompes inclinées et gainage), puis 5 minutes d’étirements. Note ta séance pour suivre ta progression.',
    nutrition: 'Une assiette équilibrée : la moitié de légumes, un quart de protéines (œufs, poisson, légumineuses), un quart de féculents complets, et de l’eau à volonté. Prépare ton prochain repas à l’avance : c’est le meilleur allié contre le grignotage.',
    spiritualite: 'Prends cinq minutes au calme : relis le verset du jour, remercie pour trois choses précises de ta journée, puis confie simplement ce qui te pèse. La régularité d’un court moment vaut mieux qu’une longue prière occasionnelle.',
    elegance: 'L’élégance commence par l’ajustement : une pièce bien coupée vaut mieux que plusieurs approximatives. Limite-toi à trois couleurs par tenue, soigne chaussures et posture, et privilégie les matières naturelles (laine, coton, lin).',
    organisation: 'Choisis les trois priorités de ta journée, commence par la plus exigeante pendant 25 minutes sans interruption, puis fais une courte pause. Le soir, note ce qui est fait et prépare la première tâche de demain.',
    general: 'Avance pas à pas : choisis une seule action concrète que tu peux faire dans les dix prochaines minutes, fais-la, puis coche-la. La constance des petits gestes construit les grands changements.',
  },
  en: {
    sport: 'Today, aim for consistency over intensity: a 20-minute brisk walk or a short session (warm-up, 3 sets of squats, incline push-ups and planks), then 5 minutes of stretching. Log your session to track your progress.',
    nutrition: 'A balanced plate: half vegetables, a quarter protein (eggs, fish, legumes), a quarter whole grains, and plenty of water. Plan your next meal ahead: it is the best way to avoid snacking.',
    spiritualite: 'Take five quiet minutes: reread today’s verse, give thanks for three specific things, then simply entrust what weighs on you. A short regular moment is worth more than an occasional long prayer.',
    elegance: 'Elegance starts with fit: one well-cut piece beats several approximate ones. Keep to three colours per outfit, care for your shoes and posture, and favour natural fabrics (wool, cotton, linen).',
    organisation: 'Pick your three priorities for the day, start with the hardest for 25 uninterrupted minutes, then take a short break. In the evening, note what is done and prepare tomorrow’s first task.',
    general: 'Move forward step by step: choose one concrete action you can do in the next ten minutes, do it, then tick it off. Small consistent steps build lasting change.',
  },
}

export const fallbackReply = (message: string, locale: 'fr' | 'en'): string => FALLBACK[locale][themeOf(message)]

/** Réponse en cas de contenu refusé par le filtre de sécurité du service : message neutre, sans détail technique. */
export const blockedReply = (locale: 'fr' | 'en'): string => locale === 'en'
  ? 'I can’t help with that request. If you are going through a difficult time, you can call 112 in an emergency.'
  : 'Je ne peux pas t’aider sur cette demande. Si tu traverses un moment difficile, tu peux appeler le 3114 (24 h/24) ou le 112 en urgence.'

// ------------------------------------------------------------------ /scanner-analyze
const B64 = /^[A-Za-z0-9+/]+={0,2}$/
export const ScanRequest = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('image'),
    purpose: z.enum(['nutrition', 'outfit']),
    image: z.object({
      mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      // 4 Mo d'image au plus (≈ 5,6 millions de caractères en base64).
      data: z.string().min(100).max(5_600_000).regex(B64),
    }).strict(),
    locale: z.enum(['fr', 'en']).default('fr'),
  }).strict(),
  z.object({ kind: z.literal('barcode'), code: z.string().regex(/^\d{8,14}$/), locale: z.enum(['fr', 'en']).default('fr') }).strict(),
])
export type ScanRequest = z.infer<typeof ScanRequest>

const kcal = z.number().min(0).max(10_000)
const grams = z.number().min(0).max(2_000)
export const NutritionAnalysis = z.object({
  dish: z.string().min(1).max(120),
  items: z.array(z.object({ name: z.string().min(1).max(80), kcal, protein_g: grams, carbs_g: grams, fat_g: grams }).strict()).min(1).max(15),
  total_kcal: kcal,
  advice: z.string().max(400),
}).strict()
export const OutfitAnalysis = z.object({
  summary: z.string().min(1).max(300),
  colors: z.array(z.string().min(1).max(30)).max(8),
  pieces: z.array(z.object({ name: z.string().min(1).max(60), material_guess: z.string().max(60) }).strict()).max(12),
  season: z.enum(['printemps', 'ete', 'automne', 'hiver', 'intemporel']),
  advice: z.array(z.string().min(1).max(200)).min(1).max(5),
}).strict()
export const ProductInfo = z.object({
  name: z.string().max(200),
  brand: z.string().max(200).nullable(),
  nutriscore: z.enum(['a', 'b', 'c', 'd', 'e']).nullable(),
  per100g: z.object({ kcal: z.number().nullable(), protein: z.number().nullable(), carbs: z.number().nullable(), sugars: z.number().nullable(), fat: z.number().nullable(), salt: z.number().nullable() }).strict(),
}).strict()

export const ScanResponse = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    remaining: z.number().int().nullable(),
    result: z.discriminatedUnion('type', [
      z.object({ type: z.literal('nutrition'), data: NutritionAnalysis }).strict(),
      z.object({ type: z.literal('outfit'), data: OutfitAnalysis }).strict(),
      z.object({ type: z.literal('product'), data: ProductInfo }).strict(),
    ]),
  }).strict(),
  z.object({ ok: z.literal(false), code: z.string(), upgrade: z.boolean().optional() }).strict(),
])
export type ScanResponse = z.infer<typeof ScanResponse>

/** Schémas de sortie imposés au modèle (sous-ensemble OpenAPI de Gemini). */
export const NUTRITION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    dish: { type: 'STRING' },
    items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, kcal: { type: 'NUMBER' }, protein_g: { type: 'NUMBER' }, carbs_g: { type: 'NUMBER' }, fat_g: { type: 'NUMBER' } }, required: ['name', 'kcal', 'protein_g', 'carbs_g', 'fat_g'] } },
    total_kcal: { type: 'NUMBER' },
    advice: { type: 'STRING' },
  },
  required: ['dish', 'items', 'total_kcal', 'advice'],
}
export const OUTFIT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    colors: { type: 'ARRAY', items: { type: 'STRING' } },
    pieces: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, material_guess: { type: 'STRING' } }, required: ['name', 'material_guess'] } },
    season: { type: 'STRING', enum: ['printemps', 'ete', 'automne', 'hiver', 'intemporel'] },
    advice: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'colors', 'pieces', 'season', 'advice'],
}

export function scanSystem(purpose: 'nutrition' | 'outfit', locale: 'fr' | 'en'): string {
  const lang = locale === 'en' ? 'English' : 'français'
  return purpose === 'nutrition'
    ? `Tu estimes la composition nutritionnelle d'un repas à partir d'une photo. Réponds en ${lang}, uniquement en JSON conforme au schéma. Estimations raisonnables par portion visible ; si l'image ne montre pas de nourriture, renvoie dish = "Aucun plat reconnu", un seul élément à 0 et un conseil pour reprendre la photo. Conseil bienveillant, sans jugement ni prescription médicale.`
    : `Tu analyses une tenue vestimentaire sur une photo. Réponds en ${lang}, uniquement en JSON conforme au schéma : résumé élégant, couleurs dominantes, pièces visibles avec matière probable, saison la plus adaptée, 1 à 5 conseils d'harmonie concrets et bienveillants. Ne commente jamais le physique, l'âge ou l'apparence de la personne.`
}

/** Convertit la réponse d'Open Food Facts (API v2) en fiche produit ; null si le produit est inconnu. */
export function productFromOff(json: unknown): z.infer<typeof ProductInfo> | null {
  const Off = z.object({
    status: z.number(),
    product: z.object({
      product_name: z.string().optional(),
      brands: z.string().optional(),
      nutriscore_grade: z.string().optional(),
      nutriments: z.record(z.unknown()).optional(),
    }).passthrough().optional(),
  }).passthrough()
  const r = Off.safeParse(json)
  if (!r.success || r.data.status !== 1 || !r.data.product) return null
  const p = r.data.product, n = p.nutriments ?? {}
  const num = (k: string): number | null => { const v = n[k]; const x = typeof v === 'string' ? Number(v) : v; return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x * 10) / 10 : null }
  const grade = (p.nutriscore_grade ?? '').toLowerCase()
  return {
    name: (p.product_name ?? '').slice(0, 200) || 'Produit sans nom',
    brand: p.brands ? p.brands.split(',')[0].trim().slice(0, 200) : null,
    nutriscore: ['a', 'b', 'c', 'd', 'e'].includes(grade) ? (grade as 'a' | 'b' | 'c' | 'd' | 'e') : null,
    per100g: { kcal: num('energy-kcal_100g'), protein: num('proteins_100g'), carbs: num('carbohydrates_100g'), sugars: num('sugars_100g'), fat: num('fat_100g'), salt: num('salt_100g') },
  }
}
