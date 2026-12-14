import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import i18n from '../../i18n'
import { DEF, convert, iso } from '../../lib'
import { btn, mount, stored, tick } from '../../testkit'
import { ATELIERS, THEMES, searchUrl } from './catalog'
import { ATELIER_HOUR, atelierDue, atelierTodo } from './useAtelierReminder'

afterEach(async () => { cleanup(); await act(async () => { await i18n.changeLanguage('fr') }) })
const todayIso = () => iso(new Date())
const at = (h: number) => { const d = new Date(); d.setHours(h, 0, 0, 0); return d }

describe('Ateliers : catalogue', () => {
  it('une longue liste (60 ou plus), identifiants valides et uniques, thèmes connus, noms français et anglais', () => {
    expect(ATELIERS.length).toBeGreaterThanOrEqual(60)
    expect(new Set(ATELIERS.map(a => a.id)).size).toBe(ATELIERS.length)
    const themes = new Set<string>(THEMES.map(t => t.k))
    for (const a of ATELIERS) { expect(a.id, a.id).toMatch(/^[a-z]{2,30}$/); expect(themes.has(a.theme), a.id).toBe(true); expect(a.fr.length).toBeGreaterThan(1); expect(a.en.length).toBeGreaterThan(1) }
    for (const id of ['signes', 'piano', 'guitare', 'violon', 'flute', 'batterie', 'chant', 'cuisine', 'patisserie', 'dessin', 'peinture', 'couture', 'tricot', 'poterie', 'calligraphie', 'danse', 'photo', 'ecriture', 'informatique', 'bricolage', 'jardinage', 'secours', 'echecs', 'langues', 'parole']) expect(ATELIERS.some(a => a.id === id), id).toBe(true)
  })
  it('aucun cours ni vidéo inventés : seul un lien de recherche YouTube est proposé', () => {
    const u = searchUrl(ATELIERS[0], false); expect(u).toMatch(/^https:\/\/www\.youtube\.com\/results\?search_query=/); expect(u).not.toMatch(/watch\?v=/)
    expect(searchUrl({ id: 'x', fr: 'Langue des signes', en: 'Sign language', theme: 'expression' }, true)).toContain(encodeURIComponent('Sign language beginner lesson'))
  })
})

describe('Ateliers : écran', () => {
  it('choisir, pratiquer un pas par jour, retirer sans perdre les jours', async () => {
    await mount('#/ateliers')
    expect(screen.getByRole('heading', { level: 1, name: 'Ateliers' })).toBeTruthy(); expect(screen.queryByRole('heading', { name: 'Mes ateliers' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Piano' })); await tick(20)
    expect(stored().ateliers.piano).toEqual({ on: true, days: [] }); expect(screen.getByRole('heading', { name: 'Mes ateliers' })).toBeTruthy()
    fireEvent.click(btn('J’ai pratiqué : Piano')); await tick(20)
    expect(stored().ateliers.piano.days).toEqual([todayIso()]); expect(screen.getByRole('button', { name: 'Fait aujourd’hui : Piano' }).hasAttribute('disabled')).toBe(true)
    const link = screen.getByRole('link', { name: 'Trouver une leçon : Piano' }); expect(link.getAttribute('href')).toContain('youtube.com/results'); expect(link.getAttribute('rel')).toContain('noopener')
    fireEvent.click(screen.getAllByRole('button', { name: 'Piano' }).at(-1)!); await tick(20) // retirer
    expect(stored().ateliers.piano).toEqual({ on: false, days: [todayIso()] }) // les jours sont conservés
    fireEvent.click(screen.getByRole('button', { name: 'Piano' })); await tick(20); expect(stored().ateliers.piano.days).toEqual([todayIso()]) // retrouvés au retour
  })

  it('plusieurs ateliers à la fois, recherche (sans accent) et thèmes', async () => {
    await mount('#/ateliers')
    fireEvent.click(screen.getByRole('button', { name: 'Guitare' })); fireEvent.click(screen.getByRole('button', { name: 'Pâtisserie' })); await tick(20)
    expect(Object.keys(stored().ateliers).sort()).toEqual(['guitare', 'patisserie'])
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un atelier' }), { target: { value: 'patis' } })
    expect(within(screen.getByRole('group', { name: 'Ateliers' })).getAllByRole('button').map(b => b.textContent)).toEqual(['Pâtisserie'])
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un atelier' }), { target: { value: 'zzzz' } }); expect(screen.getByText('Aucun atelier ne correspond.')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un atelier' }), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Musique' }))
    const names = within(screen.getByRole('group', { name: 'Ateliers' })).getAllByRole('button').map(b => b.textContent); expect(names).toContain('Violon'); expect(names).not.toContain('Cuisine')
  })

  it('anglais complet : titre, boutons, thèmes et noms des ateliers', async () => {
    await mount('#/ateliers', s => { s.ateliers = { piano: { on: true, days: [] } } }, async () => { const { setLang } = await import('../../i18n'); await setLang('en') })
    expect(screen.getByRole('heading', { level: 1, name: 'Workshops' })).toBeTruthy(); expect(screen.getByRole('button', { name: 'Sign language' })).toBeTruthy(); expect(screen.getByRole('button', { name: 'I practised: Piano' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Find a lesson: Piano' })).toBeTruthy(); expect(screen.getByRole('button', { name: 'Well-being' })).toBeTruthy()
    expect(screen.queryByText(/Ateliers|Choisir|pratiqué/)).toBeNull()
  })

  it('l’accueil du pilier Académie propose les Ateliers', async () => {
    await mount('#/academie'); expect(screen.getByRole('link', { name: /Ateliers/ }).getAttribute('href')).toBe('#/ateliers')
  })
})

describe('Ateliers : données et rappel', () => {
  it('le champ est facultatif, conservé par la conversion, et les identifiants invalides sont refusés', () => {
    const s = DEF(); expect(s.ateliers).toBeUndefined()
    const ok = JSON.parse(JSON.stringify({ ...s, ateliers: { piano: { on: true, days: ['2026-12-01'] } } })); expect(convert(ok).s?.ateliers?.piano.days).toEqual(['2026-12-01'])
    const bad = JSON.parse(JSON.stringify({ ...s, ateliers: { 'Piano!': { on: true, days: [] } } })); expect(convert(bad).s).toBeNull()
    expect(convert(JSON.parse(JSON.stringify(s))).err).toBeNull()
  })
  it('rappel : à partir de 18 h, une fois par jour, seulement avec l’accord « notifications » et un atelier à pratiquer', () => {
    const s = DEF(); s.ateliers = { piano: { on: true, days: [] }, chant: { on: false, days: [] } }
    expect(atelierTodo(s)).toEqual(['piano'])
    expect(atelierDue(s, at(19), null)).toBe(false) // pas d’accord notifications
    s.consents.notif = true
    expect(atelierDue(s, at(ATELIER_HOUR - 1), null)).toBe(false); expect(atelierDue(s, at(ATELIER_HOUR), null)).toBe(true); expect(atelierDue(s, at(21), null)).toBe(true)
    expect(atelierDue(s, at(21), iso(at(21)))).toBe(false) // déjà rappelé aujourd’hui
    s.ateliers.piano.days = [iso(at(21))]; expect(atelierDue(s, at(21), null)).toBe(false) // pas du jour déjà fait
    expect(atelierDue({ ...s, ateliers: undefined }, at(21), null)).toBe(false)
  })
})
