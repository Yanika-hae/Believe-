// Coaching sportif : contrat de la demande, schéma de la séance, consignes, et séances de secours prêtes (module pur).
// Aucune donnée de santé n'est demandée ni envoyée : seulement l'objectif, le niveau, la durée et le lieu.
import { z } from 'zod'

export const CoachRequest = z.object({
  goal: z.enum(['forme', 'force', 'souplesse', 'cardio', 'detente']),
  level: z.enum(['debutante', 'intermediaire', 'avancee']),
  minutes: z.number().int().min(10).max(60),
  place: z.enum(['maison', 'salle', 'exterieur']),
}).strict()
export type CoachRequest = z.infer<typeof CoachRequest>

const Step = z.object({ name: z.string().trim().min(2).max(80), detail: z.string().trim().min(2).max(200), seconds: z.number().int().min(10).max(900) })
export const CoachPlan = z.object({
  title: z.string().trim().min(3).max(100),
  warmup: z.array(Step).min(1).max(4),
  main: z.array(Step.extend({ rounds: z.number().int().min(1).max(6) })).min(2).max(8),
  cooldown: z.array(Step).min(1).max(4),
  encouragement: z.string().trim().min(5).max(240),
})
export type CoachPlan = z.infer<typeof CoachPlan>

const step = { type: 'object', properties: { name: { type: 'string' }, detail: { type: 'string' }, seconds: { type: 'integer' } }, required: ['name', 'detail', 'seconds'] }
export const COACH_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    title: { type: 'string' }, warmup: { type: 'array', items: step },
    main: { type: 'array', items: { ...step, properties: { ...step.properties, rounds: { type: 'integer' } }, required: [...step.required, 'rounds'] } },
    cooldown: { type: 'array', items: step }, encouragement: { type: 'string' },
  },
  required: ['title', 'warmup', 'main', 'cooldown', 'encouragement'],
}
export const COACH_SYSTEM = [
  'Tu es la coach sportive de Believe : bienveillante, précise, sécurisante. Tu tutoies. Réponds en français.',
  'Propose une séance réaliste pour la durée demandée (échauffement, corps de séance, retour au calme), adaptée au niveau et au lieu, sans matériel si « maison ».',
  'Pas de conseil médical, pas de régime, pas de chiffres de poids. Rappelle de s’arrêter en cas de douleur. Mouvements simples et décrits clairement.',
].join('\n')

const BANK: Record<CoachRequest['goal'], [string, string][]> = {
  forme: [['Squats', 'Pieds largeur de hanches, dos droit, descends comme pour t’asseoir.'], ['Pompes sur les genoux', 'Mains sous les épaules, gainage du ventre.'], ['Fentes alternées', 'Grand pas en avant, genou arrière vers le sol.'], ['Gainage', 'Sur les avant-bras, corps aligné, respire calmement.']],
  force: [['Squats lents', 'Trois secondes pour descendre, une pour remonter.'], ['Pompes', 'Sur les genoux ou les pieds selon ton niveau.'], ['Pont fessier', 'Allongée, pousse le bassin vers le haut, serre les fessiers.'], ['Superman', 'À plat ventre, lève bras et jambes doucement.']],
  souplesse: [['Chat-vache', 'À quatre pattes, arrondis puis creuse le dos au rythme du souffle.'], ['Fente basse', 'Genou arrière au sol, ouvre l’avant de la hanche.'], ['Pince assise', 'Jambes tendues, penche-toi depuis les hanches, sans forcer.'], ['Torsion allongée', 'Genoux d’un côté, regard de l’autre.']],
  cardio: [['Montées de genoux', 'Sur place, bras actifs.'], ['Jumping jacks', 'Ou pas chassés sans saut pour moins d’impact.'], ['Talons-fesses', 'Rythme régulier, buste droit.'], ['Danse libre', 'Mets ta louange préférée et bouge !']],
  detente: [['Respiration 4-6', 'Inspire 4 secondes, expire 6 secondes.'], ['Étirement des épaules', 'Bras croisé devant toi, relâche la nuque.'], ['Marche lente', 'Pose chaque pas en conscience.'], ['Posture de l’enfant', 'Front au sol, bras allongés, laisse le dos se détendre.']],
}
const LV: Record<CoachRequest['level'], { s: number; r: number }> = { debutante: { s: 30, r: 2 }, intermediaire: { s: 40, r: 3 }, avancee: { s: 45, r: 4 } }
const GOAL_LABEL: Record<CoachRequest['goal'], string> = { forme: 'Remise en forme', force: 'Renforcement', souplesse: 'Souplesse', cardio: 'Cardio joyeux', detente: 'Détente' }

/** Séance de secours prête (service indisponible ou limite atteinte) : toujours valide, adaptée à la durée. */
export function fallbackPlan(q: CoachRequest): CoachPlan {
  const { s, r } = LV[q.level], moves = BANK[q.goal]
  const rounds = Math.max(1, Math.min(6, Math.round(((q.minutes - 6) * 60) / (moves.length * (s + 15)))))
  return {
    title: GOAL_LABEL[q.goal] + ' · ' + q.minutes + ' minutes',
    warmup: [{ name: 'Mobilisation douce', detail: 'Cercles des épaules, des hanches et des chevilles.', seconds: 120 }, { name: 'Marche sur place', detail: 'Accélère progressivement.', seconds: 60 }],
    main: moves.map(([name, detail]) => ({ name, detail, seconds: s, rounds: Math.min(rounds, r + 1) })),
    cooldown: [{ name: 'Retour au calme', detail: 'Respire profondément, étire doucement les muscles travaillés.', seconds: 120 }],
    encouragement: 'Chaque séance compte. Écoute ton corps et arrête-toi en cas de douleur.',
  }
}
