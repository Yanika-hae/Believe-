// @vitest-environment node
// Lot 5 : modules purs des fonctions serveur (coaching, modération DSA, secret de la tâche planifiée).
import { describe, expect, it } from 'vitest'
import { CoachPlan, CoachRequest, fallbackPlan } from '../functions/_shared/coach.ts'
import { decisionNotice, Moderate, reporterNotice, sameSecret } from '../functions/_shared/moderation.ts'

describe('Coaching sportif', () => {
  it('séance de secours toujours valide, pour chaque objectif, niveau, durée et lieu', () => {
    for (const goal of ['forme', 'force', 'souplesse', 'cardio', 'detente'] as const)
      for (const level of ['debutante', 'intermediaire', 'avancee'] as const)
        for (const minutes of [10, 25, 60]) {
          const plan = fallbackPlan({ goal, level, minutes, place: 'maison' })
          expect(CoachPlan.safeParse(plan).success).toBe(true)
          const total = [...plan.warmup, ...plan.cooldown].reduce((a, s) => a + s.seconds, 0) + plan.main.reduce((a, s) => a + s.seconds * s.rounds, 0)
          expect(total).toBeLessThanOrEqual(minutes * 60 * 1.6)
        }
  })
  it('demande stricte : aucune donnée de santé acceptée', () => {
    expect(CoachRequest.safeParse({ goal: 'forme', level: 'debutante', minutes: 20, place: 'maison' }).success).toBe(true)
    expect(CoachRequest.safeParse({ goal: 'forme', level: 'debutante', minutes: 20, place: 'maison', poids: 70 }).success).toBe(false)
    expect(CoachRequest.safeParse({ goal: 'forme', level: 'debutante', minutes: 120, place: 'maison' }).success).toBe(false)
  })
})

describe('Modération (DSA)', () => {
  it('décision motivée obligatoire (10 caractères au moins), notices claires avec voie de contestation', () => {
    expect(Moderate.safeParse({ report_id: '00000000-0000-4000-8000-00000000000a', decision: 'remove', note: 'court' }).success).toBe(false)
    expect(Moderate.safeParse({ report_id: '00000000-0000-4000-8000-00000000000a', decision: 'remove', note: 'Contenu haineux envers une personne.' }).success).toBe(true)
    expect(decisionNotice('story', 'remove', 'Contenu haineux.')).toMatch(/^Votre story a été retirée .*Motif : Contenu haineux\..*contester/)
    expect(decisionNotice('user', 'suspend', 'Harcèlement répété.')).toMatch(/^Votre compte a été suspendu/)
    expect(reporterNotice('dismiss')).toMatch(/aucune mesure/)
  })
  it('secret de la tâche planifiée : comparaison stricte', () => {
    expect(sameSecret('abc123', 'abc123')).toBe(true)
    expect(sameSecret('abc124', 'abc123')).toBe(false)
    expect(sameSecret(null, 'abc')).toBe(false)
    expect(sameSecret('abc', undefined)).toBe(false)
  })
})
