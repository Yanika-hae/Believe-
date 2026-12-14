// Chemin de croissance de la lionne : devenir une femme accomplie selon la Bible, dans les temps modernes.
// Cinq étapes inspirées de figures bibliques, cinq domaines de vie (esprit, corps, intelligence, soin de soi et des autres, œuvre et entreprise).
// Ouvert à tous, dans une éthique chrétienne. Les points viennent uniquement des données déjà présentes sur l'appareil : rien n'est caché ni envoyé.
import type { Role, State } from '../../lib'
import { gender, type Gender } from '../gender/gender'
import { VJ } from '../../verses'

export type Stage = 0 | 1 | 2 | 3 | 4
export type Domain = 'esprit' | 'corps' | 'intelligence' | 'soin' | 'oeuvre'

export interface StageInfo {
  min: number
  /** Figure biblique de l'étape. */
  name: string
  en: string
  /** Vertu travaillée à cette étape. */
  virtue: string
  virtueEn: string
  /** Référence biblique (sans citation : on renvoie au texte). */
  ref: string
  /** Ce que cela veut dire aujourd'hui. */
  today: string
  todayEn: string
  /** Parcours masculin : référence de la parole de Jésus qui éclaire l'étape (texte Segond 1910 dans `VJ`, cité mot pour mot). */
  jesus?: string
}

export const STAGES: readonly StageInfo[] = [
  { min: 0, name: 'Ruth', en: 'Ruth', virtue: 'La fidélité', virtueEn: 'Faithfulness', ref: 'Ruth 1 à 4',
    today: 'Commencer, et rester fidèle aux petits engagements de chaque jour.', todayEn: 'Starting, and staying faithful to small daily commitments.' },
  { min: 150, name: 'Marthe et Marie', en: 'Martha and Mary', virtue: 'Servir et écouter', virtueEn: 'Serving and listening', ref: 'Luc 10, 38 à 42',
    today: 'Trouver l’équilibre entre l’action et le temps calme qui nourrit l’âme.', todayEn: 'Balancing action with the quiet time that feeds the soul.' },
  { min: 450, name: 'Débora', en: 'Deborah', virtue: 'La sagesse qui guide', virtueEn: 'Wisdom that leads', ref: 'Juges 4 et 5',
    today: 'Apprendre, décider avec discernement, et oser prendre sa place.', todayEn: 'Learning, deciding with discernment, and daring to take your place.' },
  { min: 1000, name: 'La femme vertueuse', en: 'The woman of valour', virtue: 'Bâtir avec force et dignité', virtueEn: 'Building with strength and dignity', ref: 'Proverbes 31, 10 à 31',
    today: 'Entreprendre, gérer, prendre soin des siens et de soi, avec intégrité.', todayEn: 'Building a business, managing, caring for others and yourself, with integrity.' },
  { min: 2000, name: 'Esther', en: 'Esther', virtue: 'Le courage d’une reine', virtueEn: 'A queen’s courage', ref: 'Esther 4, 14',
    today: 'Être à sa place « pour un temps comme celui-ci » : servir et rayonner dans tous les domaines.', todayEn: 'Being in your place “for such a time as this”: serving and shining in every area.' },
]

/** Parcours masculin : mêmes 5 étapes et mêmes paliers de points. */
export const STAGES_M: readonly StageInfo[] = [
  { min: 0, name: 'Joseph', en: 'Joseph', virtue: 'L’intégrité', virtueEn: 'Integrity', ref: 'Genèse 39 à 41',
    today: 'Rester droit dans les petites choses, même quand personne ne regarde.', todayEn: 'Staying upright in small things, even when no one is watching.',
    jesus: 'Luc 16:10' },
  { min: 150, name: 'Josué', en: 'Joshua', virtue: 'Le courage', virtueEn: 'Courage', ref: 'Josué 1',
    today: 'Avancer malgré la peur et tenir ses engagements.', todayEn: 'Moving forward despite fear and keeping your commitments.',
    jesus: 'Jean 16:33' },
  { min: 450, name: 'David', en: 'David', virtue: 'Le cœur', virtueEn: 'The heart', ref: '1 Samuel 16, 7',
    today: 'Soigner ce qu’il y a à l’intérieur avant l’apparence, et savoir se relever.', todayEn: 'Caring for what is inside before appearances, and getting back up.',
    jesus: 'Matthieu 22:37b' },
  { min: 1000, name: 'Salomon', en: 'Solomon', virtue: 'La sagesse', virtueEn: 'Wisdom', ref: '1 Rois 3',
    today: 'Apprendre, discerner et bâtir sur du solide.', todayEn: 'Learning, discerning and building on firm ground.',
    jesus: 'Matthieu 7:24' },
  { min: 2000, name: 'Daniel', en: 'Daniel', virtue: 'La fidélité sous pression', virtueEn: 'Faithfulness under pressure', ref: 'Daniel 1 et 6',
    today: 'Garder ses convictions au travail et dans la cité, avec respect.', todayEn: 'Holding your convictions at work and in public life, with respect.',
    jesus: 'Marc 10:45' },
]
/** Parole de Jésus (Segond 1910) d'une étape du parcours masculin. */
export const jesusWord = (x: StageInfo) => (x.jesus ? VJ.find(v => v[0] === x.jesus) : undefined)
export const stagesFor = (g: Gender): readonly StageInfo[] => (g === 'm' ? STAGES_M : STAGES)

export const DOMAINS: readonly { key: Domain; label: string; en: string }[] = [
  { key: 'esprit', label: 'Esprit', en: 'Spirit' },
  { key: 'corps', label: 'Corps', en: 'Body' },
  { key: 'intelligence', label: 'Intelligence', en: 'Mind' },
  { key: 'soin', label: 'Soin de soi et des autres', en: 'Care for self and others' },
  { key: 'oeuvre', label: 'Œuvre et entreprise', en: 'Work and enterprise' },
]

const ROLE_DOMAIN: Record<Role, Domain> = { sport: 'corps', pas: 'corps', sante: 'corps', priere: 'esprit', apprendre: 'intelligence', cours: 'intelligence', livre: 'intelligence', creatif: 'oeuvre' }
const CAT_DOMAIN: Record<string, Domain> = { Sport: 'corps', Santé: 'corps', Esprit: 'esprit', Études: 'intelligence', Créativité: 'oeuvre' }

/** Points par domaine, calculés sur les données réelles. */
export function domainXp(s: Readonly<State>): Record<Domain, number> {
  const x: Record<Domain, number> = { esprit: 0, corps: 0, intelligence: 0, soin: 0, oeuvre: 0 }
  const byId = new Map(s.habits.map(h => [h.id, h.k ? ROLE_DOMAIN[h.k] : CAT_DOMAIN[h.c] ?? 'soin']))
  for (const ids of Object.values(s.checks)) for (const id of ids) x[byId.get(id) ?? 'soin'] += 10
  const prayers = s.prayers.filter(p => p.k !== 'g'), gratitudes = s.prayers.filter(p => p.k === 'g')
  x.esprit += prayers.length * 5 + prayers.filter(p => p.a !== null).length * 10
  x.corps += Object.values(s.steps).filter(n => n >= 10_000).length * 15 + s.workouts.length * 10
  x.intelligence += s.quiz.hist.length * 10 + s.books.filter(b => b.st === 'fini').length * 40 + Object.keys(s.exo.done).length * 5
  x.soin += gratitudes.length * 5 + Math.min((s.calm ?? []).length, 20) * 2 + Object.keys(s.water).length * 2 + Object.keys(s.sleep).length * 2
  x.oeuvre += s.tasks.filter(t => t.done).length * 5 + Object.values(s.pomos).reduce((a, n) => a + n, 0) * 5 + s.archives.filter(a => a.n > 0 && a.rate >= 80).length * 50
  return x
}

export const xpFrom = (s: Readonly<State>): number => Object.values(domainXp(s)).reduce((a, n) => a + n, 0)

export function stageOf(xp: number): Stage {
  let st: Stage = 0
  STAGES.forEach((x, i) => { if (xp >= x.min) st = i as Stage })
  return st
}

/** Progression vers l'étape suivante (null à la dernière). */
export function nextStep(xp: number): { stage: Stage; next: Stage | null; pct: number; left: number } {
  const stage = stageOf(xp)
  if (stage === 4) return { stage, next: null, pct: 100, left: 0 }
  const from = STAGES[stage].min, to = STAGES[stage + 1].min
  return { stage, next: (stage + 1) as Stage, pct: Math.round(((xp - from) / (to - from)) * 100), left: to - xp }
}

/** Nom de la lionne choisi par l'utilisateur (lettres, espaces, tirets, apostrophes ; 20 caractères). */
export const LION_NAME_RE = /^[\p{L}][\p{L} '’-]{0,19}$/u
export const cleanLionName = (v: string): string | null => { const n = v.trim().replace(/\s+/g, ' '); return LION_NAME_RE.test(n) ? n : null }
/** Prénom par défaut si l'utilisatrice n'en a pas choisi (le mot « lionne » n'apparaît jamais dans l'interface). */
export const DEFAULT_LION_NAME = 'Grâce'
/** Sans choix : « Grâce » pour une femme ; pour un homme, son propre prénom. */
export const lionNameOf = (s: Readonly<State>): string =>
  s.ui.lionName || (gender(s) === 'm' ? cleanLionName(s.profile?.name ?? '') ?? 'David' : DEFAULT_LION_NAME)
