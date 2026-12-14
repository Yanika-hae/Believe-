// Ateliers au choix, ouverts à tous. Aucun cours inventé ni identifiant de vidéo : on renvoie à la recherche officielle de YouTube.
export interface Atelier { id: string; fr: string; en: string; theme: Theme }
export const THEMES = [
  { k: 'musique', fr: 'Musique', en: 'Music' },
  { k: 'cuisine', fr: 'Cuisine', en: 'Cooking' },
  { k: 'creatif', fr: 'Créatif', en: 'Creative' },
  { k: 'expression', fr: 'Expression', en: 'Expression' },
  { k: 'pratique', fr: 'Vie pratique', en: 'Practical life' },
  { k: 'esprit', fr: 'Réflexion', en: 'Thinking' },
  { k: 'bienetre', fr: 'Bien-être', en: 'Well-being' },
] as const
export type Theme = (typeof THEMES)[number]['k']

const a = (theme: Theme, id: string, fr: string, en: string): Atelier => ({ theme, id, fr, en })
/** Identifiants : lettres minuscules seulement (2 à 30), car ils servent de clés dans l'état local. */
export const ATELIERS: readonly Atelier[] = [
  a('musique', 'piano', 'Piano', 'Piano'), a('musique', 'guitare', 'Guitare', 'Guitar'), a('musique', 'violon', 'Violon', 'Violin'), a('musique', 'violoncelle', 'Violoncelle', 'Cello'), a('musique', 'flute', 'Flûte', 'Flute'),
  a('musique', 'batterie', 'Batterie', 'Drums'), a('musique', 'ukulele', 'Ukulélé', 'Ukulele'), a('musique', 'saxophone', 'Saxophone', 'Saxophone'), a('musique', 'trompette', 'Trompette', 'Trumpet'), a('musique', 'harpe', 'Harpe', 'Harp'),
  a('musique', 'harmonica', 'Harmonica', 'Harmonica'), a('musique', 'chant', 'Chant', 'Singing'), a('musique', 'solfege', 'Solfège', 'Music theory'), a('musique', 'composition', 'Composition', 'Songwriting'),
  a('cuisine', 'cuisine', 'Cuisine', 'Cooking'), a('cuisine', 'patisserie', 'Pâtisserie', 'Baking'), a('cuisine', 'pain', 'Pain et boulangerie', 'Bread making'), a('cuisine', 'cuisinemonde', 'Cuisine du monde', 'World cuisine'), a('cuisine', 'cuisinesaine', 'Cuisine équilibrée', 'Balanced cooking'),
  a('creatif', 'dessin', 'Dessin', 'Drawing'), a('creatif', 'peinture', 'Peinture', 'Painting'), a('creatif', 'aquarelle', 'Aquarelle', 'Watercolour'), a('creatif', 'couture', 'Couture', 'Sewing'), a('creatif', 'tricot', 'Tricot', 'Knitting'),
  a('creatif', 'crochet', 'Crochet', 'Crochet'), a('creatif', 'broderie', 'Broderie', 'Embroidery'), a('creatif', 'poterie', 'Poterie', 'Pottery'), a('creatif', 'calligraphie', 'Calligraphie', 'Calligraphy'), a('creatif', 'photo', 'Photographie', 'Photography'),
  a('creatif', 'origami', 'Origami', 'Origami'), a('creatif', 'sculpture', 'Sculpture', 'Sculpture'), a('creatif', 'montage', 'Montage vidéo', 'Video editing'), a('creatif', 'decoration', 'Décoration d’intérieur', 'Interior decoration'),
  a('expression', 'signes', 'Langue des signes', 'Sign language'), a('expression', 'danse', 'Danse', 'Dance'), a('expression', 'ecriture', 'Écriture', 'Writing'), a('expression', 'poesie', 'Poésie', 'Poetry'), a('expression', 'parole', 'Prise de parole', 'Public speaking'),
  a('expression', 'theatre', 'Théâtre', 'Theatre'), a('expression', 'lecturevoix', 'Lecture à voix haute', 'Reading aloud'), a('expression', 'langues', 'Langues', 'Languages'),
  a('pratique', 'informatique', 'Informatique et code', 'Computing and code'), a('pratique', 'bricolage', 'Bricolage', 'DIY'), a('pratique', 'menuiserie', 'Menuiserie', 'Woodworking'), a('pratique', 'jardinage', 'Jardinage', 'Gardening'),
  a('pratique', 'secours', 'Premiers secours', 'First aid'), a('pratique', 'budget', 'Gestion du budget', 'Budgeting'), a('pratique', 'velo', 'Réparation de vélo', 'Bike repair'), a('pratique', 'entretien', 'Entretien de la maison', 'Home care'),
  a('esprit', 'echecs', 'Échecs', 'Chess'), a('esprit', 'logique', 'Logique et sudoku', 'Logic and sudoku'), a('esprit', 'memoire', 'Techniques de mémoire', 'Memory techniques'), a('esprit', 'histoire', 'Histoire', 'History'),
  a('esprit', 'astronomie', 'Astronomie', 'Astronomy'), a('esprit', 'maths', 'Mathématiques', 'Mathematics'), a('esprit', 'philosophie', 'Philosophie', 'Philosophy'), a('esprit', 'geographie', 'Géographie', 'Geography'),
  a('bienetre', 'natation', 'Natation', 'Swimming'), a('bienetre', 'yoga', 'Yoga doux', 'Gentle yoga'), a('bienetre', 'etirements', 'Étirements', 'Stretching'), a('bienetre', 'randonnee', 'Randonnée', 'Hiking'), a('bienetre', 'respiration', 'Respiration et calme', 'Breathing and calm'),
]
export const searchUrl = (x: Atelier, en: boolean) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(en ? x.en + ' beginner lesson' : x.fr + ' cours débutant')
