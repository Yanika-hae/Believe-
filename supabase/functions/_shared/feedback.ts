// Retour de la coach sur la voix : prononciation d'une langue, éloquence, improvisation (module pur, partagé avec l'application).
// La personne s'enregistre (60 secondes au plus), l'extrait part au serveur le temps de l'analyse, il n'est JAMAIS conservé.
// Le retour est bienveillant, concret, et propose un exercice suivant : un vrai accompagnement, pas une note.
import { z } from 'zod'

export const KINDS = ['pronunciation', 'eloquence', 'improvisation'] as const
export type Kind = (typeof KINDS)[number]

/** Environ 90 secondes d'audio compressé (webm/opus, mp4/aac) ; au-delà, refusé avant tout envoi à l'IA. */
export const MAX_AUDIO_B64 = 2_200_000

export const FeedbackRequest = z.object({
  kind: z.enum(KINDS),
  /** Langue de l'interface (langue du retour). */
  locale: z.enum(['fr', 'en']).default('fr'),
  /** Langue pratiquée (prononciation). */
  lang: z.enum(['en', 'fr']).optional(),
  /** Phrase ou texte à prononcer (prononciation, éloquence). */
  target: z.string().trim().max(500).optional(),
  /** Sujet tiré au sort (improvisation). */
  topic: z.string().trim().max(240).optional(),
  audio: z.object({ mime: z.string().regex(/^audio\/[a-z0-9.+-]+(;.*)?$/i).max(80), data: z.string().min(100).max(MAX_AUDIO_B64).regex(/^[A-Za-z0-9+/=]+$/) }).strict(),
}).strict()
export type FeedbackRequest = z.infer<typeof FeedbackRequest>

const S = (min: number, max: number) => z.string().trim().min(min).max(max)
export const FeedbackModel = z.object({
  heard: S(0, 500),
  summary: S(10, 500),
  strengths: z.array(S(3, 240)).min(1).max(3),
  improvements: z.array(z.object({ point: S(3, 200), tip: S(3, 300) })).min(1).max(4),
  exercise: S(10, 400),
  encouragement: S(5, 240),
})
export type FeedbackModel = z.infer<typeof FeedbackModel>

export const FEEDBACK_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    heard: { type: 'string' }, summary: { type: 'string' }, strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'object', properties: { point: { type: 'string' }, tip: { type: 'string' } }, required: ['point', 'tip'] } },
    exercise: { type: 'string' }, encouragement: { type: 'string' },
  },
  required: ['heard', 'summary', 'strengths', 'improvements', 'exercise', 'encouragement'],
}

const COMMON = [
  'Tu es la coach de Believe : bienveillante, précise, motivante, jamais condescendante. Tu tutoies.',
  'Tu écoutes un extrait audio de quelques secondes. Si l’audio est vide, inaudible ou sans parole, dis-le gentiment dans summary et propose de réessayer (strengths et improvements restent brefs).',
  'Ne donne aucune note chiffrée. Ne juge jamais l’accent d’origine : on vise la clarté et l’intelligibilité, pas un accent « parfait ».',
  'Donne 1 à 3 points forts réels, puis 1 à 4 axes d’amélioration précis, chacun avec un conseil concret et applicable tout de suite. Termine par UN exercice court à faire maintenant et un mot d’encouragement.',
  'heard = ce que tu as compris de la phrase prononcée (vide si non pertinent). Pas de conseil médical. N’invente pas ce que tu n’as pas entendu.',
]
const BY_KIND: Record<Kind, string> = {
  pronunciation: 'Exercice : PRONONCIATION de la langue pratiquée. Compare ce que tu entends avec la phrase cible. Repère les sons mal articulés, l’accent de mot, le rythme et l’intonation, et explique comment placer la langue, les lèvres, le souffle. Cite les mots concernés.',
  eloquence: 'Exercice : ÉLOQUENCE. Évalue le débit, les pauses, le volume, la clarté de l’articulation, l’énergie et la structure (début, idée, fin). Donne des conseils de respiration et de posture vocale.',
  improvisation: 'Exercice : IMPROVISATION sur un sujet imposé. Évalue l’accroche, la structure (idée, exemple, conclusion), la fluidité, les tics de langage (euh, du coup…), la conviction et la gestion du silence. Propose un cadre simple pour la prochaine fois (ex. « un point, un exemple, une chute »).',
}
export const feedbackSystem = (kind: Kind, locale: 'fr' | 'en'): string => [...COMMON, BY_KIND[kind], locale === 'en' ? 'Answer in English.' : 'Réponds en français.'].join('\n')
export const feedbackContext = (r: FeedbackRequest): string =>
  [r.kind === 'pronunciation' ? 'Langue pratiquée : ' + (r.lang === 'fr' ? 'français' : 'anglais') + '.' : '', r.target ? 'Texte à dire : « ' + r.target + ' »' : '', r.topic ? 'Sujet : « ' + r.topic + ' »' : ''].filter(Boolean).join('\n') || 'Extrait libre.'

/** Retour de secours (service indisponible, limite atteinte) : des conseils sûrs et utiles, sans prétendre avoir écouté l'enregistrement. */
export function fallbackFeedback(kind: Kind, locale: 'fr' | 'en' = 'fr'): FeedbackModel {
  const fr: Record<Kind, FeedbackModel> = {
    pronunciation: { heard: '', summary: 'Je n’ai pas pu écouter ton enregistrement cette fois, mais voici une méthode qui fonctionne.', strengths: ['Tu t’es lancée : s’entendre parler est le meilleur entraînement.'], improvements: [{ point: 'Rythme', tip: 'Découpe la phrase en groupes de mots et marque une très courte pause entre chaque.' }, { point: 'Sons difficiles', tip: 'Isole le mot le plus difficile, répète-le 5 fois lentement, puis remets-le dans la phrase.' }], exercise: 'Écoute la phrase, répète-la en même temps que la voix (shadowing), puis réécoute-toi et compare.', encouragement: 'Chaque répétition rend ta voix plus naturelle.' },
    eloquence: { heard: '', summary: 'Je n’ai pas pu écouter ton enregistrement cette fois, voici des repères sûrs.', strengths: ['Tu as osé parler à voix haute.'], improvements: [{ point: 'Respiration', tip: 'Inspire par le nez avant chaque phrase et parle sur l’expiration.' }, { point: 'Pauses', tip: 'Fais une pause d’une seconde à la fin de chaque idée : le silence donne du poids.' }], exercise: 'Relis le même texte en ralentissant de 20 % et en articulant chaque fin de mot.', encouragement: 'La clarté se travaille, un jour après l’autre.' },
    improvisation: { heard: '', summary: 'Je n’ai pas pu écouter ton enregistrement cette fois, voici un cadre qui aide à improviser.', strengths: ['Improviser demande du courage, bravo d’essayer.'], improvements: [{ point: 'Structure', tip: 'Un point, un exemple, une conclusion : trois temps suffisent pour une minute.' }, { point: 'Tics', tip: 'Remplace « euh » par un silence : respire, puis reprends.' }], exercise: 'Retente le même sujet en commençant par une phrase d’accroche que tu as préparée.', encouragement: 'À chaque essai, tu gagnes en aisance.' },
  }
  const en: Record<Kind, FeedbackModel> = {
    pronunciation: { heard: '', summary: 'I could not listen to your recording this time, but here is a method that works.', strengths: ['You went for it: hearing yourself speak is the best training.'], improvements: [{ point: 'Rhythm', tip: 'Split the sentence into word groups and add a very short pause between them.' }, { point: 'Hard sounds', tip: 'Isolate the hardest word, repeat it 5 times slowly, then put it back in the sentence.' }], exercise: 'Listen to the sentence, repeat it along with the voice (shadowing), then listen to yourself and compare.', encouragement: 'Every repetition makes your voice more natural.' },
    eloquence: { heard: '', summary: 'I could not listen to your recording this time, here are reliable pointers.', strengths: ['You dared to speak out loud.'], improvements: [{ point: 'Breathing', tip: 'Breathe in through your nose before each sentence and speak on the out-breath.' }, { point: 'Pauses', tip: 'Pause for one second at the end of each idea: silence gives weight.' }], exercise: 'Read the same text again, 20% slower, pronouncing the end of every word.', encouragement: 'Clarity is built one day at a time.' },
    improvisation: { heard: '', summary: 'I could not listen to your recording this time, here is a frame that helps with improvising.', strengths: ['Improvising takes courage: well done for trying.'], improvements: [{ point: 'Structure', tip: 'One point, one example, one conclusion: three beats are enough for a minute.' }, { point: 'Filler words', tip: 'Replace “um” with a silence: breathe, then continue.' }], exercise: 'Try the same topic again, starting with an opening line you prepared.', encouragement: 'Each attempt makes you more at ease.' },
  }
  return (locale === 'en' ? en : fr)[kind]
}
