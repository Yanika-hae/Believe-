// La voix de la lionne : courtes répliques chaleureuses, un brin espiègles, jamais culpabilisantes (inspiration : compagnons d'apprentissage).
// Elle tutoie, comme une amie. Les répliques varient d'un jour à l'autre (choix déterministe : stable dans la journée, testable).
import { currentLang } from '../../i18n'
import { currentGrammar, type Grammar } from '../gender/gender'

export type Moment =
  | 'morning' | 'afternoon' | 'evening' | 'night'
  | 'streak_risk' | 'all_done' | 'comeback' | 'calm_day' | 'first_day'
  | 'habit_checked' | 'level_up' | 'steps_goal'

const FR: Record<Moment, readonly string[]> = {
  morning: ['Bonjour ! On commence par une petite habitude ?', 'Le soleil est levé, et moi aussi. On y va ?', 'Une journée toute neuve rien que pour toi.'],
  afternoon: ['Pause de l’après-midi : un petit pas maintenant ?', 'Tu tiens le rythme, je suis fière de toi.', 'Encore un effort, la reine en toi s’éveille.'],
  evening: ['La journée se termine en douceur. Une dernière coche ?', 'Ce soir, on savoure le chemin parcouru.', 'Avant de dormir, une petite gratitude ?'],
  night: ['Chut… je me repose. Demain, on reprend ensemble.', 'Il est tard : le repos fait aussi partie de la discipline.'],
  streak_risk: ['Ta série de {n} jours m’attend ! Une seule habitude suffit.', 'Ne laisse pas filer {n} jours d’efforts : je crois en toi !', 'Psst… ta série de {n} jours a besoin de toi ce soir.'],
  all_done: ['Tout est fait ! Tu rugis comme une reine.', 'Journée parfaite. Je fais la roue (enfin, j’essaie).', 'Bravo ! Même ma couronne brille plus.'],
  comeback: ['Te revoilà ! Tu m’as manqué. On repart doucement ?', 'Pas de reproche ici : aujourd’hui est un nouveau départ.'],
  calm_day: ['Journée calme : ta série est bien gardée. Repose-toi.', 'On souffle aujourd’hui. Je veille sur ta série.'],
  first_day: ['Enchantée ! Je suis {me}. On grandit ensemble ?', 'Bienvenue ! Moi, c’est {me}. Chaque habitude me fera grandir un peu.'],
  habit_checked: ['Bien joué !', 'Et une de plus !', 'Rugissement de fierté !', 'Tu avances, j’adore.', 'Bravo, continue comme ça !'],
  level_up: ['Je grandis grâce à toi !', 'Regarde-moi : une nouvelle étape !'],
  steps_goal: ['10 000 pas ! Mes pattes en tremblent encore.', 'Objectif de pas atteint, quelle marche royale !'],
}
const EN: Record<Moment, readonly string[]> = {
  morning: ['Good morning! Shall we start with one small habit?', 'The sun is up, and so am I. Ready?', 'A brand new day, just for you.'],
  afternoon: ['Afternoon break: one small step now?', 'You’re keeping the pace, I’m proud of you.', 'One more push, the queen in you is waking up.'],
  evening: ['The day is winding down. One last tick?', 'Tonight, let’s enjoy how far you’ve come.', 'Before bed, a little gratitude?'],
  night: ['Shh… I’m resting. Tomorrow we carry on together.', 'It’s late: rest is part of discipline too.'],
  streak_risk: ['Your {n}-day streak is waiting! One habit is enough.', 'Don’t let {n} days of effort slip away: I believe in you!', 'Psst… your {n}-day streak needs you tonight.'],
  all_done: ['All done! You roar like a queen.', 'Perfect day. I’m doing a happy dance (well, trying).', 'Well done! Even my crown shines brighter.'],
  comeback: ['You’re back! I missed you. Shall we restart gently?', 'No blame here: today is a fresh start.'],
  calm_day: ['Calm day: your streak is safe. Rest well.', 'We breathe today. I’m guarding your streak.'],
  first_day: ['Nice to meet you! I’m {me}. Shall we grow together?', 'Welcome! I’m {me}. Every habit helps me grow a little.'],
  habit_checked: ['Nice one!', 'And another!', 'A proud roar!', 'You’re moving forward, I love it.', 'Bravo, keep going!'],
  level_up: ['I’m growing thanks to you!', 'Look at me: a new step on the path!'],
  steps_goal: ['10,000 steps! My paws are still shaking.', 'Step goal reached, what a royal walk!'],
}

/** Parcours masculin : seules les répliques qui s’accordaient au féminin changent. */
const FR_M: Partial<Record<Moment, readonly string[]>> = {
  afternoon: ['Pause de l’après-midi : un petit pas maintenant ?', 'Tu tiens le rythme, je suis fier de toi.', 'Encore un effort, tu avances comme Josué.'],
  all_done: ['Tout est fait ! Tu rugis comme un roi.', 'Journée parfaite. Je fais la roue (enfin, j’essaie).', 'Bravo ! Même ma couronne brille plus.'],
  first_day: ['Enchanté ! Je suis {me}. On grandit ensemble ?', 'Bienvenue ! Moi, c’est {me}. Chaque habitude me fera grandir un peu.'],
}
/** Neutre (« Préférer ne pas préciser ») : tournures sans accord. */
const FR_N: Partial<Record<Moment, readonly string[]>> = {
  afternoon: ['Pause de l’après-midi : un petit pas maintenant ?', 'Tu tiens le rythme, bravo.', 'Encore un effort, tu avances pas à pas.'],
  all_done: ['Tout est fait ! Quelle belle journée.', 'Journée parfaite. Je fais la roue (enfin, j’essaie).', 'Bravo ! Même ma couronne brille plus.'],
  first_day: ['Enchanté de te rencontrer ! Moi, c’est {me}. On grandit ensemble ?', 'Bienvenue ! Moi, c’est {me}. Chaque habitude me fera grandir un peu.'],
}
const EN_M: Partial<Record<Moment, readonly string[]>> = {
  afternoon: ['Afternoon break: one small step now?', 'You’re keeping the pace, I’m proud of you.', 'One more push, you’re advancing like Joshua.'],
  all_done: ['All done! You roar like a king.', 'Perfect day. I’m doing a happy dance (well, trying).', 'Well done! Even my crown shines brighter.'],
}

/** Réplique du moment ; `seed` (ex. le jour) choisit la variante pour qu'elle reste stable dans la journée. */
export function line(m: Moment, seed: string, vars: Record<string, string | number> = {}, lang = currentLang(), g: Grammar = currentGrammar()): string {
  const bank = (g === 'm' ? (lang === 'en' ? EN_M : FR_M)[m] : g === 'n' ? (lang === 'en' ? EN_M : FR_N)[m] : undefined) ?? (lang === 'en' ? EN : FR)[m]
  let h = 0
  for (const c of seed + m) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return bank[h % bank.length].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))
}

/**
 * Moment de l'accueil : priorité à ce qui compte le plus maintenant
 * (premier jour, retour après absence, Journée calme, tout fait, série en danger le soir, puis l'heure).
 */
export function homeMoment(o: { hour: number; done: number; total: number; streak: number; calm: boolean; daysAway: number; firstDay: boolean }): Moment {
  if (o.firstDay) return 'first_day'
  if (o.daysAway >= 3) return 'comeback'
  if (o.calm) return 'calm_day'
  if (o.total > 0 && o.done >= o.total) return 'all_done'
  if (o.hour >= 22 || o.hour < 5) return 'night'
  if (o.hour >= 18 && o.done === 0 && o.streak > 0) return 'streak_risk'
  return o.hour < 12 ? 'morning' : o.hour < 18 ? 'afternoon' : 'evening'
}
