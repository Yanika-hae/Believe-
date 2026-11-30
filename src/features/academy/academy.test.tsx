// Académie (lot 4) : leçon d'élégance du jour, profil soin soumis au consentement, langues (A1 gratuit), répétition espacée, parcours d'une leçon.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEF, addD, iso, today } from '../../lib'
import type { State } from '../../lib'
import { ELEGANCE, LANG_LESSONS } from './content'
import { careTip, lessonOfDay } from './elegance'
import { INTERVALS, addWords, dueWords, review } from './languages'
import ElegancePage from './ElegancePage'
import LanguagesPage from './LanguagesPage'

afterEach(() => cleanup())
const live = (s0: State = DEF()) => { let s = s0; const upd = vi.fn((f: (x: State) => void) => { const n: State = JSON.parse(JSON.stringify(s)); f(n); s = n; return true }); return { get: () => s, upd } }
const props = (st: ReturnType<typeof live>) => ({ S: st.get(), upd: st.upd, m: null, setM: () => undefined, sub: '' })

describe('Élégance : une leçon par jour', () => {
  const d0 = '2026-11-30', d1 = '2026-12-01'
  it('première leçon ; terminée aujourd’hui = reste affichée ; la suivante se débloque demain', () => {
    expect(lessonOfDay(ELEGANCE, {}, d0)).toMatchObject({ status: 'todo', index: 0 })
    const done = { [ELEGANCE[0].id]: d0 }
    expect(lessonOfDay(ELEGANCE, done, d0)).toMatchObject({ status: 'done_today', index: 0, next: { id: ELEGANCE[1].id } })
    expect(lessonOfDay(ELEGANCE, done, d1)).toMatchObject({ status: 'todo', index: 1 })
    expect(lessonOfDay(ELEGANCE, Object.fromEntries(ELEGANCE.map(l => [l.id, '2026-01-01'])), d1)).toMatchObject({ status: 'all_done' })
  })
  it('conseils soin personnalisés seulement avec un profil', () => {
    expect(careTip(undefined)).toBeNull()
    expect(careTip({ skin: 'seche', hair: 'crepus', goal: 'hydratation' })).toMatch(/cheveux crépus.*peau sèche/)
  })
  it('écran : terminer la leçon du jour, la lionne annonce la suite pour demain', () => {
    const st = live()
    const { rerender } = render(<ElegancePage {...props(st)} />)
    expect(screen.getByRole('heading', { level: 2, name: ELEGANCE[0].title })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'J’ai terminé la leçon' }))
    expect(st.get().eleg?.done[ELEGANCE[0].id]).toBe(today())
    rerender(<ElegancePage {...props(st)} />)
    expect(screen.getByText(/La suivante t’attend demain/)).toBeTruthy(); expect(screen.getByText(new RegExp('Demain : « ' + ELEGANCE[1].title))).toBeTruthy()
  })
  it('profil corps et cheveux : impossible sans cocher le consentement (non pré-coché) ; retirer efface le profil', () => {
    const st = live()
    const { rerender } = render(<ElegancePage {...props(st)} />)
    const save = screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    const box = screen.getByRole('checkbox', { name: /profil corps et cheveux/ }) as HTMLInputElement
    expect(box.checked).toBe(false)
    fireEvent.click(box); fireEvent.click(save)
    expect(st.get().bodyHair).toBeTruthy(); expect(st.get().art9?.body_hair?.g).toBe(true)
    rerender(<ElegancePage {...props(st)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retirer mon consentement' }))
    expect(st.get().bodyHair).toBeUndefined(); expect(st.get().art9?.body_hair?.g).toBe(false)
  })
})

describe('Langues : répétition espacée', () => {
  const words = LANG_LESSONS[0].words, day = '2026-11-30'
  it('les mots d’une leçon entrent en boîte 1, à réviser aujourd’hui ; une seconde fois, rien ne change', () => {
    const s = DEF()
    expect(addWords(s, words, day)).toBe(words.length); expect(addWords(s, words, day)).toBe(0)
    expect(dueWords(s, words, day)).toHaveLength(words.length)
  })
  it('su : boîte suivante et intervalle plus long ; à revoir : boîte 1, aujourd’hui', () => {
    const s = DEF(); addWords(s, words, day)
    review(s, words[0].id, true, day); expect(s.srs?.[words[0].id]).toEqual({ b: 2, due: iso(addD(new Date(day + 'T12:00:00'), INTERVALS[1])) })
    review(s, words[0].id, true, '2026-12-01'); expect(s.srs?.[words[0].id].b).toBe(3)
    review(s, words[0].id, false, '2026-12-04'); expect(s.srs?.[words[0].id]).toEqual({ b: 1, due: '2026-12-04' })
    expect(dueWords(s, words, day).some(w => w.id === words[0].id)).toBe(false)
  })
  it('contenus : A1 gratuit en anglais et en français, A2 Believe Pro', () => {
    expect(LANG_LESSONS.filter(l => l.cefr_level === 'A1').every(l => !l.is_premium)).toBe(true)
    expect(LANG_LESSONS.filter(l => l.cefr_level === 'A2').every(l => l.is_premium)).toBe(true)
    expect(new Set(LANG_LESSONS.map(l => l.language_code))).toEqual(new Set(['en', 'fr']))
  })
  it('écran : ouvrir une leçon, la terminer, réviser ses mots', () => {
    const st = live()
    const { rerender } = render(<LanguagesPage {...props(st)} />)
    fireEvent.click(screen.getByRole('button', { name: /Se présenter/ }))
    expect(screen.getByText('Hello')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Autoriser le micro pour le shadowing/ })).toBeTruthy() // micro demandé seulement au besoin
    fireEvent.click(screen.getByRole('button', { name: 'Terminer la leçon' }))
    expect(Object.keys(st.get().srs ?? {})).toHaveLength(8)
    rerender(<LanguagesPage {...props(st)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Réviser 8 mots' }))
    fireEvent.click(screen.getByRole('button', { name: 'Afficher la traduction' }))
    fireEvent.click(screen.getByRole('button', { name: 'Je savais' }))
    expect(Object.values(st.get().srs ?? {}).some(x => x.b === 2)).toBe(true)
  })
  it('niveaux sans contenu annoncés « bientôt », langues à venir désactivées', () => {
    const st = live(); render(<LanguagesPage {...props(st)} />)
    fireEvent.click(screen.getByRole('tab', { name: 'C1' })); expect(screen.getByText(/niveau C1 arrivent bientôt/)).toBeTruthy()
    expect((screen.getByRole('button', { name: /Japonais/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})
