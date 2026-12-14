// Coaching sportif : contrat de la demande, schéma de la séance, consignes, et séances de secours prêtes (module pur).
// Aucune donnée de santé n'est demandée ni envoyée : l'objectif, le niveau, la durée, le lieu et, si la personne le choisit,
// une TRANCHE d'âge (jamais l'âge exact). Chaque exercice du corps de séance renvoie à un exercice illustré du catalogue.
import { z } from 'zod'
import { AGE_BANDS, EXERCISES, EXERCISE_IDS, adapt, exerciseById, type AgeBand, type Level } from './exercises.ts'

export const CoachRequest = z.object({
  goal: z.enum(['forme', 'force', 'souplesse', 'cardio', 'detente']),
  level: z.enum(['debutante', 'intermediaire', 'avancee']),
  minutes: z.number().int().min(10).max(60),
  place: z.enum(['maison', 'salle', 'exterieur']),
  ageBand: z.enum(AGE_BANDS as unknown as [AgeBand, ...AgeBand[]]).optional(),
}).strict()
export type CoachRequest = z.infer<typeof CoachRequest>

const Step = z.object({ name: z.string().trim().min(2).max(80), detail: z.string().trim().min(2).max(240), seconds: z.number().int().min(10).max(900) })
export const CoachPlan = z.object({
  title: z.string().trim().min(3).max(100),
  warmup: z.array(Step).min(1).max(4),
  main: z.array(Step.extend({ rounds: z.number().int().min(1).max(6), ex: z.enum(EXERCISE_IDS).optional() })).min(2).max(8),
  cooldown: z.array(Step).min(1).max(4),
  encouragement: z.string().trim().min(5).max(240),
})
export type CoachPlan = z.infer<typeof CoachPlan>

const step = { type: 'object', properties: { name: { type: 'string' }, detail: { type: 'string' }, seconds: { type: 'integer' } }, required: ['name', 'detail', 'seconds'] }
export const COACH_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    title: { type: 'string' }, warmup: { type: 'array', items: step },
    main: { type: 'array', items: { ...step, properties: { ...step.properties, rounds: { type: 'integer' }, ex: { type: 'string', enum: [...EXERCISE_IDS] } }, required: [...step.required, 'rounds', 'ex'] } },
    cooldown: { type: 'array', items: step }, encouragement: { type: 'string' },
  },
  required: ['title', 'warmup', 'main', 'cooldown', 'encouragement'],
}
export const COACH_SYSTEM = [
  'Tu es la coach sportive de Believe : bienveillante, précise, sécurisante. Tu tutoies. Réponds en français.',
  'Propose une séance réaliste pour la durée demandée (échauffement, corps de séance, retour au calme), adaptée au niveau, au lieu et à la tranche d’âge, sans matériel si « maison ».',
  'Chaque exercice du corps de séance DOIT être choisi dans cette liste (champ ex) : ' + EXERCISES.map(e => e.id + ' (' + e.name.fr + ')').join(', ') + '. Le champ detail reprend le conseil d’exécution adapté au niveau.',
  'Tranche d’âge 45-59 : amplitudes modérées, récupérations un peu plus longues. Tranche 60+ : aucun saut ni impact, appui d’une chaise possible, durées réduites.',
  'Pas de conseil médical, pas de régime, pas de chiffres de poids. Rappelle de s’arrêter en cas de douleur. Mouvements simples et décrits clairement.',
].join('\n')

const BANK: Record<CoachRequest['goal'], string[]> = {
  forme: ['squat', 'pompes_genoux', 'fente', 'gainage'],
  force: ['squat', 'pompes_genoux', 'pont_fessier', 'superman'],
  souplesse: ['chat_vache', 'pince_assise', 'etirement_epaule', 'pont_fessier'],
  cardio: ['jumping_jacks', 'montees_genoux', 'talons_fesses', 'squat'],
  detente: ['chat_vache', 'etirement_epaule', 'pince_assise', 'pont_fessier'],
}
const LV: Record<Level, { s: number; r: number }> = { debutante: { s: 30, r: 2 }, intermediaire: { s: 40, r: 3 }, avancee: { s: 45, r: 4 } }
const GOAL_LABEL: Record<CoachRequest['goal'], string> = { forme: 'Remise en forme', force: 'Renforcement', souplesse: 'Souplesse', cardio: 'Cardio joyeux', detente: 'Détente' }

/** Séance de secours prête (service indisponible ou limite atteinte) : toujours valide, avec figures, adaptée au niveau, à l'âge et à la durée. */
export function fallbackPlan(q: CoachRequest): CoachPlan {
  const { s, r } = LV[q.level], band = q.ageBand ?? null
  const moves = BANK[q.goal].map(id => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e)
  const sec = (e: (typeof moves)[number]) => Math.max(10, Math.round(s * adapt(e, q.level, band).factor / 5) * 5)
  const rounds = Math.max(1, Math.min(6, Math.round(((q.minutes - 6) * 60) / (moves.length * (s + 15)))))
  return {
    title: GOAL_LABEL[q.goal] + ' · ' + q.minutes + ' minutes',
    warmup: [{ name: 'Mobilisation douce', detail: 'Cercles des épaules, des hanches et des chevilles.', seconds: 120 }, { name: 'Marche sur place', detail: 'Accélère progressivement.', seconds: 60 }],
    main: moves.map(e => ({ name: e.name.fr, detail: adapt(e, q.level, band).tip, seconds: sec(e), rounds: Math.min(rounds, r + (band === '60+' ? 0 : 1)), ex: e.id })),
    cooldown: [{ name: 'Retour au calme', detail: 'Respire profondément, étire doucement les muscles travaillés.', seconds: 120 }],
    encouragement: 'Chaque séance compte. Écoute ton corps et arrête-toi en cas de douleur.',
  }
}
