// Textes français (langue de référence). Toute clé ajoutée ici doit exister dans en.ts (contrôlé par le typage et par un test).
export const fr = {
  lang: { label: 'Langue', fr: 'Français', en: 'English', system: 'Langue de l’appareil', saved: 'Langue enregistrée.' },
  nav: {
    main: 'Navigation principale', home: 'Accueil', academy: 'Académie', lifestyle: 'Lifestyle', community: 'Communauté',
    companion: 'Compagnon Believe', companionOpen: 'Ouvrir le Compagnon Believe', settings: 'Paramètres', profile: 'Mon profil', all: 'Toutes les rubriques',
  },
  hubs: {
    academy: {
      title: 'Académie', lead: 'Apprendre, chaque jour, avec élégance.',
      library: { t: 'Bibliothèque', d: 'Fiches de lecture, points clés et axes de débat' },
      eloquence: { t: 'Éloquence et quiz', d: 'Exercices du jour, quiz et improvisation' },
      media: { t: 'Élan, Louange & Podcasts', d: 'Louange, danse, podcasts, métiers, débats et actualité' },
      elegance: { t: 'Élégance & Soins', d: 'La leçon du jour : bienséance, art de la table, style' },
      languages: { t: 'Langues & Vocabulaire', d: 'Du niveau A1 au C2, à votre rythme' },
      workshops: { t: 'Ateliers', d: 'Musique, cuisine, couture, langue des signes : à vous de choisir' },
    },
    lifestyle: {
      title: 'Lifestyle', lead: 'Le quotidien, soigné dans les moindres détails.',
      recipes: { t: 'Recettes & Espace Courses', d: 'Idées de repas et liste de courses' },
      shopping: { t: 'Shopping Élégance', d: 'Tenues de saison, par gamme de prix' },
      scanner: { t: 'Scanner', d: 'Analyse d’un repas, d’une tenue ou d’un code-barres' },
      health: { t: 'Santé', d: 'Poids, hydratation, sommeil, suivi' },
      sport: { t: 'Sport & Podomètre', d: 'Séances, programmes et pas du jour' },
      work: { t: 'Espace Pro & Calendrier', d: 'Priorités, planning et concentration' },
      notes: { t: 'Notes & Dictaphone', d: 'Carnet, enregistrements et prompteur' },
    },
    community: {
      title: 'Communauté', lead: 'Avancer ensemble, avec bienveillance.',
      evolution: { t: 'Mon évolution & Invitations', d: 'Votre carte d’évolution à partager, et 14 jours Pro offerts pour vous et une proche' },
      share: { t: 'Partage avec des amis', d: 'Votre bilan et vos badges, à partager si vous le souhaitez' },
      friends: { t: 'Amis & Stories', d: 'Vos proches et leurs stories du jour, visibles 24 heures' },
      messages: { t: 'Messagerie', d: 'Conversations privées et groupes entre amies' },
      challenges: { t: 'Jeux & Défis', d: 'Défis de 7 jours et quiz à deux' },
      evolution_m: 'Votre carte d’évolution à partager, et 14 jours Pro offerts pour vous et un proche',
      messages_m: 'Conversations privées et groupes entre amis',
      evolution_n: 'Votre carte d’évolution à partager, et 14 jours Pro offerts pour vous et un proche',
      messages_n: 'Conversations privées et groupes entre proches',
      soon: 'Bientôt',
    },
  },
  states: {
    loading: 'Chargement', offline: 'Hors ligne : vous voyez les données enregistrées sur cet appareil.',
    error: 'Ce contenu n’a pas pu être chargé. Vérifiez votre connexion puis réessayez.', retry: 'Réessayer',
    empty: 'Rien ici pour le moment.',
  },
  info: { open: 'En savoir plus : {{topic}}', close: 'Fermer' },
  lion: {
    label: '{{name}}',
    idle_welcome: '{{name}} vous salue.', success_habit: '{{name}} célèbre votre réussite.',
    soft_encouragement: '{{name}} vous encourage avec douceur.', focus_academy: '{{name}} est concentrée avec vous.',
    rest_evening: '{{name}} se repose : belle soirée.',
    dance: '{{name}} danse de joie.', love: '{{name}} vous envoie de l’amour.', surprised: '{{name}} est toute surprise.', proud: '{{name}} est fière de vous.', wink: '{{name}} vous fait un clin d’œil.',
    working: '{{name}} réfléchit avec vous.', focus_academy_m: '{{name}} est concentré avec vous.', surprised_m: '{{name}} est tout surpris.', proud_m: '{{name}} est fier de vous.',
    greet: { morning: 'Bonjour', afternoon: 'Bon après-midi', evening: 'Bonsoir' },
    line: {
      idle_welcome: 'Une journée de plus pour avancer, pas à pas.',
      success_habit: 'Bravo, votre régularité porte ses fruits.',
      soft_encouragement: 'Hier n’est plus là : aujourd’hui suffit. Une seule habitude, et c’est déjà gagné.',
      focus_academy: 'Un moment d’étude, et l’esprit grandit.',
      rest_evening: 'Prenez le temps de souffler. Demain, nous reprendrons ensemble.',
    },
  },
}

/** Même forme que fr, chaque texte étant une chaîne. */
export type Dict<T> = { [K in keyof T]: T[K] extends string ? string : Dict<T[K]> }
export type Messages = Dict<typeof fr>
