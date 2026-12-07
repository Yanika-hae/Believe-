// Traduction des textes écrits en français dans le code des écrans : anglais si la langue choisie est l'anglais, sinon le texte tel quel.
import i18n from 'i18next'
import { EN } from './screens-en'

export const tr = (fr: string): string => (i18n.language?.startsWith('en') ? EN[fr] ?? fr : fr)
