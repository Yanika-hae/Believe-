import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { VF, VM } from './verses'
import { btn, iso, mount, reopen, stored, tick, type, withCrypto } from './testkit'

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })

const today = () => iso(new Date())
const first = (s: { ui: { onboard: boolean; verseDay: string | null } }) => { s.ui.onboard = false; s.ui.verseDay = null }
const h1 = () => screen.getByRole('heading', { level: 1 }).textContent
const win = () => screen.queryByRole('dialog', { name: 'Verset du jour' })
const fill = () => {
  fireEvent.click(screen.getByRole('radio', { name: 'Femme' })); type('Prénom', 'Ada'); type('Âge', '30'); type('Taille (cm)', '170'); type('Poids de départ (kg)', '71'); type('Poids actuel (kg)', '65'); type('Poids cible (kg)', '60')
  fireEvent.change(screen.getByLabelText('Sexe utilisé dans les formules de santé'), { target: { value: 'F' } })
}

describe('Rubriques 1 et 2 : accueil guidé du premier lancement (orientation, autorisations, espace)', () => {
  const toProfile = () => { fireEvent.click(btn('Commencer')); fireEvent.click(btn('Continuer')) }

  it('trois étapes : orientation, autorisations et consentements, espace ; le titre de chaque étape reçoit le focus', async () => {
    await mount('#/4', first)
    expect(h1()).toBe('Bienvenue dans Believe'); expect(document.activeElement?.id).toBe('onb-t'); expect(screen.getByText('Étape 1 sur 3')).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull(); expect(screen.queryByRole('link', { name: /Actions rapides|IA/ })).toBeNull() // pas de navigation tant que l’accueil guidé n’est pas fini
    expect(screen.getByText(/Sans compte, tout reste enregistré sur cet appareil/)).toBeTruthy()
    expect(stored().ui.onboard).toBe(false); expect(win()).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Spiritualité' })); fireEvent.click(btn('Commencer'))
    expect(h1()).toBe('Vos autorisations'); expect(document.activeElement?.id).toBe('onb-t'); expect(screen.getByText('Étape 2 sur 3')).toBeTruthy()
    expect(stored().ui.goal).toBe('spiritualite')
    fireEvent.click(btn('Continuer')); expect(h1()).toBe('Votre espace'); expect(screen.getByText('Étape 3 sur 3')).toBeTruthy()
    expect(screen.getByText(/organisé autour de votre objectif : Spiritualité/)).toBeTruthy()
    fireEvent.click(btn('Enregistrer et commencer')); expect(screen.getByText('Faites un choix pour le profil affiché.')).toBeTruthy(); expect(h1()).toBe('Votre espace'); expect(stored().profile).toBeNull()
    fill(); type('Poids cible (kg)', '40'); fireEvent.click(btn('Enregistrer et commencer')); expect(screen.getByText(/Objectif refusé/)).toBeTruthy(); expect(stored().profile).toBeNull() // les contrôles du profil s’appliquent aussi ici
    type('Poids cible (kg)', '60'); fireEvent.click(btn('Enregistrer et commencer'))
    expect(stored().profile).toMatchObject({ name: 'Ada', g: 'F', w: 65, t: 60, ws: 71 }); expect(stored().ui.onboard).toBe(true)
    expect(screen.getByText('Bonjour Ada')).toBeTruthy(); expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeTruthy()
    const d = win()!; expect(d).toBeTruthy(); expect(VF.some(v => within(d).queryByText('« ' + v[1] + ' »'))).toBe(true) // le premier verset est celui du profil
    fireEvent.click(within(d).getByRole('button', { name: 'Continuer' })); expect(win()).toBeNull(); expect(stored().ui.verseDay).toBe(today())
  })

  it('prénom de la lionne choisi dès l’inscription (facultatif, contrôlé)', async () => {
    await mount('#/4', first)
    type('Comment veux-tu m’appeler ?', '<b>'); fireEvent.click(btn('Commencer'))
    expect(screen.getByText('Choisissez un prénom de 1 à 20 lettres.')).toBeTruthy(); expect(h1()).toBe('Bienvenue dans Believe')
    type('Comment veux-tu m’appeler ?', ' Grâce '); fireEvent.click(btn('Commencer'))
    expect(h1()).toBe('Vos autorisations'); expect(stored().ui.lionName).toBe('Grâce')
  })

  it('consentements Art. 9 : jamais pré-cochés, chaque choix enregistré et horodaté (accord comme refus)', async () => {
    await mount('#/4', first)
    fireEvent.click(btn('Commencer'))
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(boxes).toHaveLength(3); expect(boxes.every(b => !b.checked)).toBe(true)
    expect(stored().art9).toBeUndefined() // rien n’est enregistré avant « Continuer »
    fireEvent.click(screen.getByRole('checkbox', { name: /Santé et sport/ }))
    const before = Date.now(); fireEvent.click(btn('Continuer'))
    const a = stored().art9
    expect(a.health_sport).toMatchObject({ g: true, v: '1.0' }); expect(a.body_hair).toMatchObject({ g: false }); expect(a.spiritual_prayers).toMatchObject({ g: false })
    expect(Date.parse(a.health_sport.at)).toBeGreaterThanOrEqual(before - 1000)
    fireEvent.click(btn('Retour')); expect((screen.getByRole('checkbox', { name: /Santé et sport/ }) as HTMLInputElement).checked).toBe(true) // le choix est repris
  })

  it('autorisations non bloquantes : un refus de la caméra ou des notifications laisse continuer', async () => {
    vi.stubGlobal('Notification', { requestPermission: () => Promise.resolve('denied') })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => Promise.reject(new Error('NotAllowedError')) } })
    await mount('#/4', first)
    fireEvent.click(btn('Commencer'))
    const [n, c] = screen.getAllByRole('button', { name: 'Autoriser' })
    fireEvent.click(n); fireEvent.click(c); await tick(10)
    expect(screen.getAllByRole('button', { name: /Refusé/ })).toHaveLength(2)
    fireEvent.click(btn('Continuer')); expect(h1()).toBe('Votre espace')
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined })
  })

  it('profil Homme : accord masculin et verset de la liste Homme', async () => {
    await mount('#/4', first)
    toProfile(); fireEvent.click(screen.getByRole('radio', { name: 'Homme' })); type('Prénom', 'Léo'); type('Âge', '30'); type('Taille (cm)', '180'); type('Poids de départ (kg)', '85'); type('Poids actuel (kg)', '80'); type('Poids cible (kg)', '75')
    fireEvent.change(screen.getByLabelText('Sexe utilisé dans les formules de santé'), { target: { value: 'M' } }); fireEvent.click(btn('Enregistrer et commencer'))
    expect(screen.getByText('Prêt pour aujourd’hui ?')).toBeTruthy(); expect(VM.some(v => within(win()!).queryByText('« ' + v[1] + ' »'))).toBe(true)
  })

  it('« Passer pour l’instant » aux deux premières étapes, « Commencer sans profil » à la dernière : aucun profil, l’application s’ouvre', async () => {
    await mount('#/4', first)
    fireEvent.click(btn('Passer pour l’instant')); expect(stored().ui.onboard).toBe(true); expect(stored().profile).toBeNull()
    expect(screen.getByText('Bienvenue')).toBeTruthy(); expect(screen.getByText('Renseignez votre profil pour recevoir des versets adaptés.')).toBeTruthy()
    expect([...VF, ...VM].some(v => within(win()!).queryByText('« ' + v[1] + ' »'))).toBe(true) // sans profil : liste complète
    cleanup(); await mount('#/4', first); fireEvent.click(btn('Commencer')); fireEvent.click(btn('Passer pour l’instant')); expect(stored().ui.onboard).toBe(true); expect(win()).toBeTruthy()
    cleanup(); await mount('#/4', first); toProfile(); type('Prénom', 'Ada') // saisie non enregistrée
    expect(screen.queryByRole('button', { name: 'Passer pour l’instant' })).toBeNull()
    fireEvent.click(btn('Commencer sans profil')); expect(stored().profile).toBeNull(); expect(stored().ui.onboard).toBe(true); expect(win()).toBeTruthy()
  })

  it('« Retour » revient à l’étape précédente à chaque écran', async () => {
    await mount('#/4', first)
    fireEvent.click(btn('Commencer')); fireEvent.click(btn('Retour')); expect(h1()).toBe('Bienvenue dans Believe')
    toProfile(); fireEvent.click(btn('Retour')); expect(h1()).toBe('Vos autorisations'); fireEvent.click(btn('Continuer')); expect(h1()).toBe('Votre espace')
  })

  it('fermer l’application en cours de route : sans profil enregistré, l’accueil guidé reprend à la première étape ; avec un profil, l’application s’ouvre directement', async () => {
    await mount('#/4', first); toProfile(); type('Prénom', 'Ada') // saisie jamais enregistrée
    cleanup(); await reopen('#/4'); expect(h1()).toBe('Bienvenue dans Believe'); expect(screen.getByText('Étape 1 sur 3')).toBeTruthy(); expect(stored().ui.onboard).toBe(false)
    toProfile(); expect((screen.getByLabelText('Prénom') as HTMLInputElement).value).toBe(''); fill(); fireEvent.click(btn('Enregistrer et commencer'))
    cleanup(); await reopen('#/4'); expect(screen.getByText('Bonjour Ada')).toBeTruthy(); expect(screen.queryByText('Étape 1 sur 3')).toBeNull(); expect(stored().ui.onboard).toBe(true)
  })

  it('un utilisateur existant ne revoit jamais l’accueil guidé (état déjà marqué) ; les liens de la page ne le contournent pas', async () => {
    await mount('#/6'); expect(screen.queryByText('Étape 1 sur 3')).toBeNull(); expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeTruthy()
    cleanup(); await mount('#/6', first); expect(h1()).toBe('Bienvenue dans Believe'); expect(location.hash).toBe('#/6') // même une adresse profonde passe d’abord par l’accueil guidé
  })

  it('PIN oublié = tout effacer : l’accueil guidé revient au lancement suivant, mais pas dans la foulée de l’effacement', async () => {
    withCrypto()
    await mount('#/4', s => { s.profile = { g: 'F', name: 'Ada', age: 30, h: 170, w: 65, t: 60, ws: 71, lv: 'I', sx: 'F' } }, async () => { await (await import('./pin')).setPin('4821', 1, 1000) })
    fireEvent.click(btn('PIN oublié ?')); fireEvent.click(btn('Effacer et réinitialiser'))
    expect(await screen.findByText('Bienvenue')).toBeTruthy(); expect(screen.queryByText('Étape 1 sur 3')).toBeNull(); expect(win()).toBeNull() // pas d’accueil guidé ni de verset juste après l’effacement
    cleanup(); await tick(10); expect(localStorage.getItem('believe:v2')).toBeNull() // plus aucune donnée
    expect(localStorage.getItem('believe:gate')).toBeNull() // l'accord (âge et documents) est effacé avec le reste
    await reopen('#/4'); expect(h1()).toBe('Bienvenue sur Believe') // l'écran d'entrée revient d'abord
    fireEvent.change(screen.getByLabelText('Ton âge'), { target: { value: '30' } }); screen.getAllByRole('checkbox').forEach(c => fireEvent.click(c)); fireEvent.click(btn('Accepter et continuer')); await tick(10)
    expect(h1()).toBe('Bienvenue dans Believe'); expect(screen.getByText('Étape 1 sur 3')).toBeTruthy()
  })
})
