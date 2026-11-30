/**
 * Identité de l'éditeur (Mentions légales, LCEN art. 6) et informations de vente (CGV). À RENSEIGNER avant toute mise en ligne publique :
 * un champ vide s'affiche « à renseigner » ; aucune valeur n'est inventée.
 */
export const PUBLISHER = {
  /** Dénomination sociale (ou nom et prénom pour une personne physique). */
  nom: '',
  /** Forme juridique et capital social, ex. « SAS au capital de 1 000 € ». */
  forme: '',
  /** Adresse du siège social. */
  siege: '',
  /** Numéro d'immatriculation (RCS / RNE) et numéro de TVA intracommunautaire. */
  rcs: '',
  tva: '',
  /** Directeur ou directrice de la publication. */
  directeur: '',
  /** Contact général et support (cahier des charges 5.7). */
  contact: 'contact@believe-app.com',
  /** Contact pour l'exercice des droits RGPD (cahier des charges 5.4). */
  privacy: 'privacy@believe-app.com',
  /** Médiateur de la consommation (Code de la consommation, art. L.612-1) : nom et site. */
  mediateur: '',
  hebergeur: 'Supabase Inc. (base de données, authentification, stockage, fonctions serveur ; infrastructure Amazon Web Services, région de l’Union européenne choisie à la création du projet) et Vercel Inc. (site web), États-Unis',
}
export const LEGAL_VERSION = '30 novembre 2026'
