// Catalogue des exercices du coaching sportif (module pur, partagé entre l'application et la fonction serveur ai-coach).
// Chaque exercice a deux postures clés (départ, arrivée) dessinées par l'application en figures originales (aucune image tierce),
// des conseils d'exécution, une variante par niveau, et une règle d'adaptation selon la tranche d'âge (jamais l'âge exact).
// Ce n'est pas un avis médical : les textes rappellent de s'arrêter en cas de douleur.

export type Pt = readonly [number, number]
/** Posture : articulations dans une boîte de 100 × 100 (le sol est à y = 90). `arch` courbe le dos (+ : vers le haut). */
export interface Pose { head: Pt; neck: Pt; hip: Pt; le: Pt; lh: Pt; re: Pt; rh: Pt; lk: Pt; lf: Pt; rk: Pt; rf: Pt; arch?: number }
export type Level = 'debutante' | 'intermediaire' | 'avancee'
export type AgeBand = '18-29' | '30-44' | '45-59' | '60+'
export const LEVELS: readonly Level[] = ['debutante', 'intermediaire', 'avancee']
export const AGE_BANDS: readonly AgeBand[] = ['18-29', '30-44', '45-59', '60+']

export interface Exercise {
  id: string
  name: { fr: string; en: string }
  /** Trois conseils courts d'exécution. */
  cues: { fr: readonly [string, string, string]; en: readonly [string, string, string] }
  /** Variante selon le niveau. */
  level: Record<Level, { fr: string; en: string }>
  impact: 'low' | 'high'
  /** Version douce proposée à partir de 60 ans (et aux débutantes) pour un exercice à impact. */
  gentle?: { fr: string; en: string }
  poses: readonly [Pose, Pose]
}

const P = (head: Pt, neck: Pt, hip: Pt, le: Pt, lh: Pt, re: Pt, rh: Pt, lk: Pt, lf: Pt, rk: Pt, rf: Pt, arch?: number): Pose => ({ head, neck, hip, le, lh, re, rh, lk, lf, rk, rf, arch })

export const EXERCISES: readonly Exercise[] = [
  {
    id: 'squat', name: { fr: 'Squat', en: 'Squat' }, impact: 'low',
    cues: { fr: ['Pieds largeur de hanches, dos droit.', 'Descends comme pour t’asseoir, genoux dans l’axe des pieds.', 'Pousse dans les talons pour remonter.'], en: ['Feet hip-width apart, back straight.', 'Sit back as if on a chair, knees over your toes.', 'Push through your heels to stand.'] },
    level: { debutante: { fr: 'Descends à moitié, en t’appuyant sur une chaise.', en: 'Go halfway down, holding a chair.' }, intermediaire: { fr: 'Descends jusqu’à ce que les cuisses soient parallèles au sol.', en: 'Lower until your thighs are parallel to the floor.' }, avancee: { fr: 'Ralentis : 3 secondes pour descendre, 1 pour remonter.', en: 'Slow it down: 3 seconds down, 1 up.' } },
    poses: [P([50, 14], [50, 22], [50, 52], [52, 36], [54, 48], [48, 36], [46, 48], [53, 72], [54, 90], [47, 72], [46, 90]), P([56, 30], [54, 38], [38, 66], [64, 42], [74, 44], [60, 44], [70, 46], [60, 70], [56, 90], [56, 71], [50, 90])],
  },
  {
    id: 'fente', name: { fr: 'Fente avant', en: 'Forward lunge' }, impact: 'low',
    cues: { fr: ['Grand pas en avant, buste droit.', 'Descends le genou arrière vers le sol.', 'Pousse sur le pied avant pour revenir.'], en: ['Take a big step forward, chest tall.', 'Lower your back knee toward the floor.', 'Push through the front foot to return.'] },
    level: { debutante: { fr: 'Petit pas, main sur un mur pour l’équilibre.', en: 'Small step, one hand on a wall for balance.' }, intermediaire: { fr: 'Pas normal, genou arrière à quelques centimètres du sol.', en: 'Normal step, back knee a few centimetres off the floor.' }, avancee: { fr: 'Ajoute une pause de 2 secondes en bas.', en: 'Add a 2-second pause at the bottom.' } },
    poses: [P([50, 14], [50, 22], [50, 52], [58, 38], [56, 50], [42, 38], [44, 50], [53, 72], [54, 90], [47, 72], [46, 90]), P([50, 28], [50, 36], [50, 64], [60, 46], [56, 56], [42, 46], [44, 56], [68, 66], [72, 90], [34, 84], [22, 90])],
  },
  {
    id: 'pompes_genoux', name: { fr: 'Pompes sur les genoux', en: 'Knee push-ups' }, impact: 'low',
    cues: { fr: ['Mains sous les épaules, ventre gainé.', 'Descends la poitrine vers le sol, coudes à 45°.', 'Pousse pour remonter sans cambrer.'], en: ['Hands under shoulders, core tight.', 'Lower your chest, elbows at 45°.', 'Push up without arching your back.'] },
    level: { debutante: { fr: 'Appuie-toi sur un meuble stable, mains en hauteur.', en: 'Lean on a sturdy surface, hands raised.' }, intermediaire: { fr: 'Sur les genoux, poitrine proche du sol.', en: 'On your knees, chest close to the floor.' }, avancee: { fr: 'Sur la pointe des pieds, corps bien droit.', en: 'On your toes, body in one straight line.' } },
    poses: [P([26, 44], [32, 52], [64, 68], [32, 70], [32, 88], [32, 70], [32, 88], [78, 88], [90, 80], [78, 88], [90, 80]), P([24, 72], [30, 76], [62, 80], [42, 82], [32, 88], [42, 82], [32, 88], [78, 88], [90, 82], [78, 88], [90, 82])],
  },
  {
    id: 'gainage', name: { fr: 'Gainage', en: 'Plank' }, impact: 'low',
    cues: { fr: ['Avant-bras au sol, coudes sous les épaules.', 'Corps droit de la tête aux talons.', 'Respire calmement, ventre serré.'], en: ['Forearms on the floor, elbows under shoulders.', 'Body straight from head to heels.', 'Breathe calmly, core tight.'] },
    level: { debutante: { fr: 'Sur les genoux, 15 à 20 secondes.', en: 'On your knees, 15 to 20 seconds.' }, intermediaire: { fr: 'Sur les pieds, 30 secondes.', en: 'On your toes, 30 seconds.' }, avancee: { fr: 'Sur les pieds, 45 à 60 secondes.', en: 'On your toes, 45 to 60 seconds.' } },
    poses: [P([20, 60], [26, 64], [56, 74], [28, 86], [38, 86], [28, 86], [38, 86], [72, 80], [88, 86], [72, 80], [88, 86]), P([20, 58], [26, 62], [56, 71], [28, 86], [38, 86], [28, 86], [38, 86], [72, 78], [88, 86], [72, 78], [88, 86])],
  },
  {
    id: 'pont_fessier', name: { fr: 'Pont fessier', en: 'Glute bridge' }, impact: 'low',
    cues: { fr: ['Sur le dos, genoux pliés, pieds à plat.', 'Monte le bassin en serrant les fessiers.', 'Redescends lentement, sans cambrer.'], en: ['On your back, knees bent, feet flat.', 'Lift your hips, squeezing your glutes.', 'Lower slowly without arching.'] },
    level: { debutante: { fr: 'Monte à mi-hauteur, 8 répétitions.', en: 'Lift halfway, 8 repetitions.' }, intermediaire: { fr: 'Bassin bien aligné, 12 répétitions.', en: 'Hips fully aligned, 12 repetitions.' }, avancee: { fr: 'Sur une jambe, en alternant.', en: 'On one leg, alternating.' } },
    poses: [P([14, 84], [22, 84], [50, 84], [34, 86], [44, 88], [34, 86], [44, 88], [66, 66], [70, 88], [66, 66], [70, 88]), P([14, 84], [22, 84], [50, 66], [34, 86], [44, 88], [34, 86], [44, 88], [68, 62], [72, 88], [68, 62], [72, 88])],
  },
  {
    id: 'superman', name: { fr: 'Superman', en: 'Superman' }, impact: 'low',
    cues: { fr: ['À plat ventre, bras tendus devant.', 'Soulève bras et jambes en même temps.', 'Garde la nuque longue, regard au sol.'], en: ['Face down, arms stretched forward.', 'Lift arms and legs together.', 'Keep your neck long, eyes on the floor.'] },
    level: { debutante: { fr: 'Soulève seulement les bras, puis les jambes.', en: 'Lift only the arms, then only the legs.' }, intermediaire: { fr: 'Bras et jambes ensemble, pause de 2 secondes.', en: 'Arms and legs together, 2-second pause.' }, avancee: { fr: 'Pause de 4 secondes, mouvements lents.', en: '4-second pause, slow movements.' } },
    poses: [P([22, 84], [28, 86], [58, 86], [16, 86], [8, 86], [16, 86], [8, 86], [74, 86], [90, 86], [74, 86], [90, 86]), P([22, 80], [28, 82], [58, 86], [18, 78], [8, 74], [18, 78], [8, 74], [74, 80], [90, 74], [74, 80], [90, 74])],
  },
  {
    id: 'jumping_jacks', name: { fr: 'Jumping jacks', en: 'Jumping jacks' }, impact: 'high',
    cues: { fr: ['Écarte jambes et bras en même temps.', 'Réceptionne en douceur sur l’avant des pieds.', 'Garde un rythme régulier.'], en: ['Open legs and arms together.', 'Land softly on the balls of your feet.', 'Keep a steady rhythm.'] },
    level: { debutante: { fr: 'Rythme tranquille, 20 secondes.', en: 'Easy pace, 20 seconds.' }, intermediaire: { fr: 'Rythme soutenu, 30 secondes.', en: 'Steady pace, 30 seconds.' }, avancee: { fr: 'Rythme rapide, 45 secondes.', en: 'Fast pace, 45 seconds.' } },
    gentle: { fr: 'Sans saut : pas chassés, un pied après l’autre, bras en haut.', en: 'No jump: step out one foot at a time, arms overhead.' },
    poses: [P([50, 14], [50, 22], [50, 52], [40, 38], [38, 52], [60, 38], [62, 52], [48, 72], [47, 90], [52, 72], [53, 90]), P([50, 14], [50, 22], [50, 52], [36, 14], [28, 6], [64, 14], [72, 6], [40, 72], [30, 90], [60, 72], [70, 90])],
  },
  {
    id: 'montees_genoux', name: { fr: 'Montées de genoux', en: 'High knees' }, impact: 'high',
    cues: { fr: ['Monte un genou à la hauteur de la hanche.', 'Balance les bras en opposition.', 'Reste grande, ne te penche pas en arrière.'], en: ['Lift one knee to hip height.', 'Swing your arms in opposition.', 'Stay tall, do not lean back.'] },
    level: { debutante: { fr: 'Marche en montant les genoux, sans courir.', en: 'Walk, lifting your knees, no running.' }, intermediaire: { fr: 'Petit trot sur place, 30 secondes.', en: 'Light jog on the spot, 30 seconds.' }, avancee: { fr: 'Rythme rapide, 45 secondes.', en: 'Fast pace, 45 seconds.' } },
    gentle: { fr: 'En marchant : monte le genou à mi-hauteur, un pied toujours au sol.', en: 'Walking: lift the knee halfway, one foot always on the floor.' },
    poses: [P([50, 14], [50, 22], [50, 52], [42, 38], [48, 30], [58, 38], [52, 30], [48, 72], [47, 90], [52, 72], [53, 90]), P([50, 14], [50, 22], [50, 52], [42, 36], [52, 44], [58, 36], [46, 44], [60, 50], [58, 68], [52, 72], [53, 90])],
  },
  {
    id: 'talons_fesses', name: { fr: 'Talons-fesses', en: 'Butt kicks' }, impact: 'high',
    cues: { fr: ['Ramène le talon vers la fesse.', 'Genoux orientés vers le sol.', 'Bras qui accompagnent le rythme.'], en: ['Bring your heel toward your glute.', 'Knees pointing down.', 'Arms follow the rhythm.'] },
    level: { debutante: { fr: 'Lentement, en te tenant à une chaise.', en: 'Slowly, holding a chair.' }, intermediaire: { fr: 'Rythme régulier, 30 secondes.', en: 'Steady rhythm, 30 seconds.' }, avancee: { fr: 'Rythme rapide, 45 secondes.', en: 'Fast pace, 45 seconds.' } },
    gentle: { fr: 'Sans rebond : plie une jambe puis l’autre, en restant près d’un appui.', en: 'No bounce: bend one leg then the other, staying near a support.' },
    poses: [P([50, 14], [50, 22], [50, 52], [44, 38], [46, 50], [56, 38], [54, 50], [49, 72], [48, 90], [51, 72], [52, 90]), P([50, 14], [50, 22], [50, 52], [44, 36], [52, 44], [56, 36], [46, 44], [49, 72], [48, 90], [52, 72], [38, 62])],
  },
  {
    id: 'chat_vache', name: { fr: 'Chat-vache', en: 'Cat-cow' }, impact: 'low',
    cues: { fr: ['À quatre pattes, mains sous les épaules.', 'Inspire en creusant le dos, regard devant.', 'Expire en arrondissant le dos, menton vers la poitrine.'], en: ['On all fours, hands under shoulders.', 'Inhale, arching your back, eyes forward.', 'Exhale, rounding your back, chin to chest.'] },
    level: { debutante: { fr: 'Petits mouvements, 5 cycles.', en: 'Small movements, 5 cycles.' }, intermediaire: { fr: 'Grands mouvements, 8 cycles.', en: 'Full movements, 8 cycles.' }, avancee: { fr: 'Très lent, 10 cycles au rythme du souffle.', en: 'Very slow, 10 cycles with your breath.' } },
    poses: [P([24, 48], [30, 56], [66, 58], [30, 72], [30, 88], [30, 72], [30, 88], [68, 76], [84, 88], [68, 76], [84, 88], -8), P([22, 66], [30, 58], [66, 58], [30, 72], [30, 88], [30, 72], [30, 88], [68, 76], [84, 88], [68, 76], [84, 88], 12)],
  },
  {
    id: 'pince_assise', name: { fr: 'Pince assise', en: 'Seated forward fold' }, impact: 'low',
    cues: { fr: ['Jambes tendues, dos long.', 'Penche-toi depuis les hanches.', 'Va doucement, sans forcer, respire.'], en: ['Legs straight, back long.', 'Fold forward from the hips.', 'Go gently, no forcing, keep breathing.'] },
    level: { debutante: { fr: 'Genoux légèrement pliés, mains sur les cuisses.', en: 'Knees slightly bent, hands on your thighs.' }, intermediaire: { fr: 'Mains vers les chevilles, 30 secondes.', en: 'Hands toward your ankles, 30 seconds.' }, avancee: { fr: 'Mains aux pieds, 45 secondes de respiration lente.', en: 'Hands to your feet, 45 seconds of slow breathing.' } },
    poses: [P([38, 44], [38, 54], [38, 86], [50, 70], [62, 68], [50, 70], [62, 68], [62, 86], [86, 86], [62, 86], [86, 86]), P([70, 58], [62, 58], [38, 86], [72, 70], [84, 82], [72, 70], [84, 82], [62, 86], [86, 86], [62, 86], [86, 86], 4)],
  },
  {
    id: 'etirement_epaule', name: { fr: 'Étirement des épaules', en: 'Shoulder stretch' }, impact: 'low',
    cues: { fr: ['Tends un bras en travers de la poitrine.', 'Aide-toi de l’autre main, sans tirer fort.', 'Relâche la nuque, tiens 20 secondes.'], en: ['Stretch one arm across your chest.', 'Use the other hand gently.', 'Relax your neck, hold 20 seconds.'] },
    level: { debutante: { fr: 'Tiens 15 secondes par côté.', en: 'Hold 15 seconds each side.' }, intermediaire: { fr: 'Tiens 20 secondes par côté.', en: 'Hold 20 seconds each side.' }, avancee: { fr: 'Tiens 30 secondes par côté, en respirant lentement.', en: 'Hold 30 seconds each side, breathing slowly.' } },
    poses: [P([50, 14], [50, 22], [50, 52], [40, 38], [38, 52], [60, 38], [62, 52], [48, 72], [47, 90], [52, 72], [53, 90]), P([50, 14], [50, 22], [50, 52], [44, 32], [64, 34], [58, 38], [46, 34], [48, 72], [47, 90], [52, 72], [53, 90])],
  },
] as const

export const EXERCISE_IDS = EXERCISES.map(e => e.id) as [string, ...string[]]
export const exerciseById = (id: string | undefined): Exercise | undefined => EXERCISES.find(e => e.id === id)

/** Tranche d'âge à partir de l'âge saisi sur l'appareil ; l'âge exact n'est jamais envoyé. null si inconnu ou mineur. */
export function ageBandOf(age: number | null | undefined): AgeBand | null {
  if (typeof age !== 'number' || !Number.isFinite(age) || age < 18 || age > 120) return null
  return age < 30 ? '18-29' : age < 45 ? '30-44' : age < 60 ? '45-59' : '60+'
}

export interface Adapted { tip: string; /** Coefficient sur la durée ou les répétitions. */ factor: number; gentle: boolean }
/** Adaptation d'un exercice : variante du niveau, version douce (impact) et coefficient selon le niveau et la tranche d'âge. */
export function adapt(ex: Exercise, level: Level, band: AgeBand | null, lang: 'fr' | 'en' = 'fr'): Adapted {
  const byLevel = { debutante: 0.8, intermediaire: 1, avancee: 1.2 }[level]
  const byAge = band === '60+' ? 0.8 : band === '45-59' ? 0.9 : 1
  const gentle = ex.impact === 'high' && (band === '60+' || band === '45-59' || level === 'debutante') && !!ex.gentle
  const tip = gentle && ex.gentle ? ex.gentle[lang] : ex.level[level][lang]
  return { tip, factor: Math.round(byLevel * byAge * 100) / 100, gentle }
}
