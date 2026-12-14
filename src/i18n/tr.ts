// Traduction des textes écrits en français dans le code des écrans : anglais si la langue choisie est l'anglais, sinon le texte tel quel.
import i18n from 'i18next'
import { EN } from './screens-en'
import { accord } from './accords'
import { currentGrammar } from '../features/gender/gender'

export const tr = (fr: string): string => (i18n.language?.startsWith('en') ? EN[fr] ?? fr : accord(fr, currentGrammar()))
