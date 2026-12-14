import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { DEF, convert } from '../../lib'
import type { Profile, State } from '../../lib'
import { VJ } from '../../verses'
import { accord } from '../../i18n/accords'
import { btn, mount, stored, tick, type } from '../../testkit'
import { gender, grammar } from './gender'
import { DEFAULT_LION_NAME, STAGES, STAGES_M, jesusWord, lionNameOf, stagesFor } from '../lioness/growth'
import { line, type Moment } from '../lioness/voice'

afterEach(async () => { cleanup(); await act(async () => { await i18n.changeLanguage('fr') }) })

const P: Profile = { g: 'F', name: 'Ada', age: 30, h: 170, w: 65, t: 60, ws: 71, lv: 'I', sx: 'F' }
const withP = (g: Profile['g'], mascot?: 'm' | 'f', name = 'Ada'): State => { const s = DEF(); s.profile = { ...P, g, name }; if (mascot) s.ui.mascot = mascot; return s }
const MOMENTS: Moment[] = ['morning', 'afternoon', 'evening', 'night', 'streak_risk', 'all_done', 'comeback', 'calm_day', 'first_day', 'habit_checked', 'level_up', 'steps_goal']

describe('Parcours selon le genre : point de bascule', () => {
  it('le chemin et les accords ne dépendent que du choix de la personne ; sans profil, le parcours d’origine', () => {
    expect([gender(DEF()), grammar(DEF())]).toEqual(['f', 'f'])
    expect([gender(withP('F')), grammar(withP('F'))]).toEqual(['f', 'f'])
    expect([gender(withP('M')), grammar(withP('M'))]).toEqual(['m', 'm'])
    // « Préférer ne pas préciser » : accords neutres, mascotte au choix (jamais devinée)
    expect([gender(withP('N')), grammar(withP('N'))]).toEqual(['f', 'n'])
    expect([gender(withP('N', 'm')), grammar(withP('N', 'm'))]).toEqual(['m', 'n'])
    expect(gender(withP('F', 'm'))).toBe('f') // le choix de mascotte ne compte que pour « ne pas préciser »
  })

  it('5 étapes pour tout le monde (Stage reste 0 à 4) ; Joseph, Josué, David, Salomon, Daniel ; mêmes paliers de points', () => {
    expect(STAGES_M.map(s => s.name)).toEqual(['Joseph', 'Josué', 'David', 'Salomon', 'Daniel'])
    expect(STAGES_M.length).toBe(5); expect(STAGES.length).toBe(5)
    expect(STAGES_M.map(s => s.min)).toEqual(STAGES.map(s => s.min))
    expect(stagesFor('m')).toBe(STAGES_M); expect(stagesFor('f')).toBe(STAGES)
  })

  it('Jésus est présent à chaque étape : sa parole (Segond 1910) figure mot pour mot dans les versets contrôlés, avec sa référence', () => {
    for (const st of STAGES_M) {
      const w = jesusWord(st)
      expect(w, st.name).toBeTruthy()
      expect(VJ.some(v => v[0] === w![0] && v[1] === w![1]), st.name).toBe(true)
      expect(w![1].length).toBeGreaterThan(30)
    }
    expect(STAGES_M.map(s => s.jesus)).toEqual(['Luc 16:10', 'Jean 16:33', 'Matthieu 22:37b', 'Matthieu 7:24', 'Marc 10:45'])
    expect(STAGES.every(s => s.jesus === undefined)).toBe(true) // le parcours féminin ne change pas
  })

  it('prénom par défaut : le prénom de la personne pour un homme, « Grâce » pour une femme ; le prénom choisi l’emporte', () => {
    expect(lionNameOf(withP('M', undefined, 'Léo'))).toBe('Léo')
    expect(lionNameOf(withP('F', undefined, 'Ada'))).toBe(DEFAULT_LION_NAME)
    expect(lionNameOf(withP('N', 'm', 'Sam'))).toBe('Sam'); expect(lionNameOf(withP('N', 'f', 'Sam'))).toBe(DEFAULT_LION_NAME)
    const s = withP('M', undefined, 'Léo'); s.ui.lionName = 'Caleb'; expect(lionNameOf(s)).toBe('Caleb')
  })

  it('jamais « lionne » ni « lion » à l’écran : étapes, répliques, dans les deux langues et selon les accords', () => {
    const txt: string[] = []
    for (const st of [...STAGES, ...STAGES_M]) txt.push(st.name, st.virtue, st.virtueEn, st.today, st.todayEn)
    for (const lang of ['fr', 'en'] as const) for (const g of ['f', 'm', 'n'] as const) for (const m of MOMENTS) for (const seed of ['a', 'b', 'c', 'd']) txt.push(line(m, seed, { n: 3, me: 'Grâce' }, lang, g))
    for (const t of txt) expect(t).not.toMatch(/\blionn?e?s?\b/i)
  })

  it('accords : le texte d’origine (féminin) devient masculin ou neutre ; les mots non concernés sont intacts', () => {
    expect(accord('Ajoute une amie. Tes amies voient tes stories.', 'f')).toBe('Ajoute une amie. Tes amies voient tes stories.')
    expect(accord('Ajoute une amie. Tes amies voient tes stories.', 'm')).toBe('Ajoute un ami. Tes amis voient tes stories.')
    expect(accord('Ajoute une amie. Tes amies voient tes stories.', 'n')).toBe('Ajoute un proche. Tes proches voient tes stories.')
    expect(accord('Mes amies', 'm')).toBe('Mes amis'); expect(accord('Amies', 'm')).toBe('Amis'); expect(accord('Vous êtes maintenant amies !', 'm')).toBe('Vous êtes maintenant amis !')
    expect(accord('une fois connectée, tu es majeure', 'm')).toBe('une fois connecté, tu es majeur'); expect(accord('tu es majeure', 'n')).toBe('tu es majeur(e)')
    expect(accord('Camille Lamie', 'm')).toBe('Camille Lamie') // pas de mot coupé
  })

  it('répliques de la mascotte : accords masculins et neutres (« fier », « Enchanté »), féminins inchangés', () => {
    expect(line('afternoon', 'x', {}, 'fr', 'f')).toMatch(/fière|reine/)
    for (const seed of ['a', 'b', 'c', 'd', 'e']) { expect(line('afternoon', seed, {}, 'fr', 'm')).not.toMatch(/fière|reine|Enchantée/); expect(line('first_day', seed, { me: 'Léo' }, 'fr', 'm')).not.toMatch(/Enchantée/); expect(line('all_done', seed, {}, 'fr', 'n')).not.toMatch(/reine/) }
  })

  it('les données existantes restent valides : le profil « ne pas préciser » et la mascotte choisie passent la validation, une autre valeur est refusée', () => {
    const ok = withP('N', 'm'); expect(convert(JSON.parse(JSON.stringify(ok))).err).toBeNull(); expect(convert(JSON.parse(JSON.stringify(ok))).s?.ui.mascot).toBe('m')
    const bad = JSON.parse(JSON.stringify(withP('F'))); bad.profile.g = 'X'; expect(convert(bad).s).toBeNull()
    expect(convert(JSON.parse(JSON.stringify(withP('F')))).err).toBeNull()
  })
})

describe('Parcours selon le genre : écrans', () => {
  it('chemin d’un homme : Joseph à Daniel, avec pour chaque étape la parole de Jésus (Segond 1910) et sa référence ; chemin féminin inchangé', async () => {
    const { JourneySheet } = await import('../lioness/Journey')
    const props = { upd: () => true, open: true, onClose: () => {} }
    render(<JourneySheet S={withP('M', undefined, 'Léo')} {...props} />)
    for (const st of STAGES_M) { expect(screen.getAllByText(st.name).length).toBeGreaterThan(0); const w = jesusWord(st)!; expect(screen.getByText(new RegExp(w[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeTruthy() }
    expect(screen.getByText(/Devenir un homme accompli/)).toBeTruthy(); expect(screen.queryByText('Ruth')).toBeNull()
    cleanup(); render(<JourneySheet S={withP('F')} {...props} />)
    expect(screen.getByText('Ruth')).toBeTruthy(); expect(screen.getByText(/Devenir une femme accomplie/)).toBeTruthy(); expect(screen.queryByText(/Segond/)).toBeNull()
    cleanup(); render(<JourneySheet S={withP('N', 'f')} {...props} />); expect(screen.getByText(/Devenir une personne accomplie/)).toBeTruthy()
  })

  it('profil : « Préférer ne pas préciser » propose le choix de la mascotte, et l’enregistre', async () => {
    await mount('#/1')
    fireEvent.click(screen.getByRole('radio', { name: 'Préférer ne pas préciser' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mascotte à la crinière fauve' }))
    type('Prénom', 'Sam'); type('Âge', '30'); type('Taille (cm)', '170'); type('Poids de départ (kg)', '71'); type('Poids actuel (kg)', '65'); type('Poids cible (kg)', '60')
    fireEvent.change(screen.getByLabelText('Sexe utilisé dans les formules de santé'), { target: { value: 'M' } })
    fireEvent.click(btn('Enregistrer')); await tick(20)
    const s = stored(); expect(s.profile.g).toBe('N'); expect(s.ui.mascot).toBe('m'); expect(s.profile.name).toBe('Sam')
  })

  it('accueil d’un homme : accords au masculin, aucune mention de « lion »', async () => {
    await mount('#/4', s => { s.profile = { ...P, g: 'M', name: 'Léo', sx: 'M' } })
    expect(document.body.textContent).not.toMatch(/\blionn?e?\b/i)
    expect(screen.getByText('Prêt pour aujourd’hui ?')).toBeTruthy()
  })

  it('communauté (hub) : « entre amis » pour un homme, « entre proches » en neutre, « entre amies » inchangé pour une femme', async () => {
    await mount('#/communaute', s => { s.profile = { ...P, g: 'M', sx: 'M' } }); expect(screen.getByText('Conversations privées et groupes entre amis')).toBeTruthy()
    cleanup(); await mount('#/communaute', s => { s.profile = { ...P, g: 'N' } }); expect(screen.getByText('Conversations privées et groupes entre proches')).toBeTruthy()
    cleanup(); await mount('#/communaute', s => { s.profile = P }); expect(screen.getByText('Conversations privées et groupes entre amies')).toBeTruthy()
  })

  it('Amis et Messages : les textes passent par le point de bascule (« Mes amis » pour un homme, « My friends » en anglais)', async () => {
    const { setGender } = await import('./gender'); const { tr } = await import('../../i18n/tr')
    setGender('m', 'm'); expect(tr('Mes amies')).toBe('Mes amis'); expect(tr('Inviter une amie')).toBe('Inviter un ami')
    setGender('f', 'n'); expect(tr('Mes amies')).toBe('Mes proches')
    setGender('f', 'f'); expect(tr('Mes amies')).toBe('Mes amies')
    await act(async () => { await i18n.changeLanguage('en') }); setGender('m', 'm'); expect(tr('Mes amies')).toBe('My friends'); setGender('f', 'f')
  })
})
