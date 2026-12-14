// Points de bascule du parcours selon le genre. Jamais deviné : seul le choix fait dans le profil compte.
//  - `gender(s)` : le CHEMIN (figures bibliques, mascotte) : 'm' ou 'f'. Sans profil : parcours d’origine ('f').
//  - `grammar(s)` : les ACCORDS du français : 'f', 'm', ou 'n' (neutre : « Préférer ne pas préciser » ; sans profil : texte d’origine).
// Avec « Préférer ne pas préciser », la personne choisit la mascotte (`ui.mascot`) ; l’interface reste neutre.
import type { State } from '../../lib'

export type Gender = 'f' | 'm'
export type Grammar = 'f' | 'm' | 'n'
export const gender = (s: Readonly<State>): Gender => (s.profile?.g === 'M' ? 'm' : s.profile?.g === 'N' && s.ui.mascot === 'm' ? 'm' : 'f')
export const grammar = (s: Readonly<State>): Grammar => (s.profile?.g === 'M' ? 'm' : s.profile?.g === 'N' ? 'n' : 'f')

let current: Gender = 'f', currentG: Grammar = 'f'
/** Fixés par l’application à chaque rendu (comme le prénom et l’étape de la mascotte). */
export const setGender = (g: Gender, gr: Grammar = g) => { current = g; currentG = gr }
export const currentGender = () => current
export const currentGrammar = () => currentG
