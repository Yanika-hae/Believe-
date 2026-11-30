// Offre Believe : Gratuit et Believe Pro (cahier des charges 3.1). Règles pures, sans vocabulaire « crédits ».

export type Plan = 'monthly' | 'yearly'
export const PRICES: Record<Plan, { label: string; amount: string; note: string }> = {
  monthly: { label: 'Mensuel', amount: '7,99 € / mois', note: 'Sans engagement' },
  yearly: { label: 'Annuel', amount: '59,99 € / an', note: 'Soit 5,00 € / mois' },
}

/** Limites de l'offre gratuite (le serveur applique les mêmes : voir les Edge Functions et les triggers). */
export const FREE_LIMITS = {
  customHabits: 3,
  companionPerDay: 5,
  scansPerDay: 3,
  stepsHistoryDays: 7,
  storiesPerDay: 1,
  libraryPerMonth: 1,
} as const

export type PaywallContext = 'habits' | 'companion' | 'scanner' | 'steps_history' | 'library' | 'academy' | 'prayers_cloud' | 'stories' | 'coach' | 'general'

/** Message contextuel et bienveillant : il dit ce que Pro apporte ici, jamais ce qui « manque » ni de compteur technique. */
export const PAYWALL_COPY: Record<PaywallContext, { title: string; line: string }> = {
  habits: { title: 'Construisez toutes vos routines', line: 'Avec Believe Pro, créez autant d’habitudes que vous le souhaitez, avec des rappels intelligents.' },
  companion: { title: 'Continuez la conversation', line: 'Avec Believe Pro, le Compagnon Believe vous accompagne sans limite, avec des conseils détaillés et un suivi dans la durée.' },
  scanner: { title: 'Analysez sans compter', line: 'Avec Believe Pro, analysez autant de repas et de tenues que vous le souhaitez, avec des fiches nutrition avancées.' },
  steps_history: { title: 'Voyez tout votre chemin parcouru', line: 'Avec Believe Pro, retrouvez l’historique complet de vos pas et vos statistiques mensuelles.' },
  library: { title: 'Toute la bibliothèque', line: 'Avec Believe Pro, accédez à toutes les fiches de lecture, et demandez une fiche pour n’importe quel livre ou auteur.' },
  coach: { title: 'Ta coach chaque jour', line: 'Avec Believe Pro, ta coach prépare autant de séances sur mesure que tu le souhaites.' },
  academy: { title: 'L’Académie complète', line: 'Avec Believe Pro : bienséance, art de la table, et les langues du niveau A1 à C2.' },
  prayers_cloud: { title: 'Vos prières sur tous vos appareils', line: 'Avec Believe Pro, vos prières sont sauvegardées et synchronisées, toujours chiffrées par votre appareil.' },
  stories: { title: 'Partagez sans limite', line: 'Avec Believe Pro, publiez autant de stories que vous le souhaitez et créez des groupes.' },
  general: { title: 'Believe Pro', line: 'Toute l’expérience Believe, sans limite et sans publicité.' },
}

export const PRO_BENEFITS: readonly string[] = [
  'Habitudes illimitées et rappels intelligents',
  'Compagnon Believe sans limite, conseils détaillés',
  'Analyses illimitées des repas et des tenues',
  'Académie complète et toute la bibliothèque',
  'Prières sauvegardées et synchronisées (chiffrées)',
  'Historique complet et statistiques mensuelles',
  'Expérience 100 % sans publicité',
]

/** Faut-il proposer Believe Pro avant d'ajouter une habitude personnalisée ? (Les habitudes existantes ne sont jamais retirées.) */
export const needsProForHabit = (customCount: number, isPro: boolean): boolean => !isPro && customCount >= FREE_LIMITS.customHabits
