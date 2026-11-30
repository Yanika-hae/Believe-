// Modération (DSA) : contrat de la décision et textes des notices (module pur, partagé avec le client et les tests).
import { z } from 'zod'

export const Moderate = z.object({
  report_id: z.string().uuid(),
  decision: z.enum(['remove', 'dismiss', 'suspend']),
  /** Exposé des motifs (art. 17 DSA) : transmis à la personne concernée. */
  note: z.string().trim().min(10).max(2000),
}).strict()
export type Moderate = z.infer<typeof Moderate>

const WHAT: Record<string, string> = { story: 'votre story', message: 'votre message', user: 'votre compte' }
export function decisionNotice(target: 'story' | 'message' | 'user', decision: Moderate['decision'], note: string): string {
  const act = decision === 'suspend' ? 'Votre compte a été suspendu' : (WHAT[target] ?? 'votre contenu').replace(/^./, c => c.toUpperCase()) + ' a été retiré' + (target === 'story' ? 'e' : '')
  return act + ' à la suite d’un signalement. Motif : ' + note + ' Vous pouvez contester cette décision en répondant depuis Paramètres > Aide (examen par une personne, sous 7 jours).'
}
export function reporterNotice(decision: Moderate['decision']): string {
  return decision === 'dismiss'
    ? 'Merci pour votre signalement. Après examen, le contenu ne contrevient pas à nos règles : aucune mesure n’a été prise.'
    : 'Merci pour votre signalement. Après examen, des mesures ont été prises. Vous pouvez aussi bloquer la personne concernée.'
}

/** Comparaison à temps constant (secret de la tâche planifiée). */
export function sameSecret(a: string | null, b: string | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
