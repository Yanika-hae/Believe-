// Habitudes (lot 3) : 2 suggestions selon l'objectif (jamais imposées aux utilisateurs existants), Journée calme (série gelée), 3 rappels quotidiens.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEF, addD, iso, streak } from '../../lib'
import type { State } from '../../lib'
import { addSuggestion, applyStarters, dueNudge, isPristine, missingSuggestions, toggleCalm } from './habits'
import { CalmAndNudges } from './HabitExtras'

afterEach(() => { cleanup(); vi.useRealTimers() })
const day = (n: number) => iso(addD(new Date(), n))
const at = (h: number, m = 0) => { const d = new Date(2026, 10, 30, h, m); return d }

describe('Suggestions de départ', () => {
  it.each([
    ['sport', ['sport', 'pas']], ['spiritualite', ['priere', 'livre']], ['elegance', ['livre', 'creatif']], ['discipline', ['sport', 'apprendre']], [undefined, ['priere', 'pas']],
  ] as const)('objectif %s → deux suggestions %j', (goal, roles) => {
    const s = DEF(); expect(applyStarters(s, goal)).toBe(true)
    expect(s.habits.map(h => h.k).sort()).toEqual([...roles].sort())
    expect(missingSuggestions(s)).toHaveLength(6)
  })
  it('jamais appliqué à un utilisateur existant (coches, habitudes modifiées) : rien n’est retiré', () => {
    const a = DEF(); a.checks[day(-3)] = ['h1']; expect(isPristine(a)).toBe(false); expect(applyStarters(a, 'sport')).toBe(false); expect(a.habits).toHaveLength(8)
    const b = DEF(); b.habits[0].n = 'Course du matin'; expect(applyStarters(b, 'sport')).toBe(false)
  })
  it('une suggestion se rajoute une seule fois, avec son rôle (liens automatiques conservés)', () => {
    const s = DEF(); applyStarters(s, 'sport')
    expect(addSuggestion(s, 'priere')).toBe(true); expect(addSuggestion(s, 'priere')).toBe(false)
    expect(s.habits.find(h => h.k === 'priere')).toMatchObject({ id: 'h5', n: 'Prier le matin' })
  })
})

describe('Journée calme : la série est gelée, ni perdue ni gagnée', () => {
  const withChecks = (days: number[], calm: number[] = []): State => {
    const s = DEF(); for (const d of days) s.checks[day(d)] = ['h1']; for (const c of calm) toggleCalm(s, day(c)); return s
  }
  it('sans Journée calme, un jour manqué casse la série', () => expect(streak(withChecks([0, -1, -3, -4]), 'h1')).toBe(2))
  it('avec une Journée calme le jour manqué, la série continue (sans compter ce jour)', () => expect(streak(withChecks([0, -1, -3, -4], [-2]), 'h1')).toBe(4))
  it('Journée calme aujourd’hui sans coche : la série d’hier reste intacte', () => expect(streak(withChecks([-1, -2], [0]), 'h1')).toBe(2))
  it('activer puis retirer', () => { const s = DEF(); expect(toggleCalm(s, day(0))).toBe(true); expect(toggleCalm(s, day(0))).toBe(false); expect(s.calm).toEqual([]) })
})

describe('Trois rappels quotidiens (08 h, 13 h, 20 h)', () => {
  const on = { on: true, last: null }
  it('matin : toujours (s’il y a des habitudes) ; midi et soir : seulement s’il reste à faire', () => {
    expect(dueNudge(at(8, 5), on, { calm: false, done: 0, total: 2 })).toMatchObject({ slot: '2026-11-30@08', hour: 8 })
    expect(dueNudge(at(13, 1), on, { calm: false, done: 1, total: 2 })?.body).toMatch(/Plus qu’une habitude/)
    expect(dueNudge(at(13, 1), on, { calm: false, done: 2, total: 2 })).toBeNull()
    expect(dueNudge(at(20, 30), on, { calm: false, done: 0, total: 3 })?.body).toMatch(/Il reste 3 habitudes/)
  })
  it('un seul rappel par créneau ; pas de rattrapage au-delà de 3 h ; rien avant 8 h', () => {
    expect(dueNudge(at(13, 30), { on: true, last: '2026-11-30@13' }, { calm: false, done: 0, total: 2 })).toBeNull()
    expect(dueNudge(at(13, 30), { on: true, last: '2026-11-30@08' }, { calm: false, done: 0, total: 2 })?.slot).toBe('2026-11-30@13')
    expect(dueNudge(at(11, 30), on, { calm: false, done: 0, total: 2 })).toBeNull()
    expect(dueNudge(at(7, 59), on, { calm: false, done: 0, total: 2 })).toBeNull()
  })
  it('désactivés, Journée calme ou aucune habitude : aucun rappel', () => {
    expect(dueNudge(at(8), { on: false, last: null }, { calm: false, done: 0, total: 2 })).toBeNull()
    expect(dueNudge(at(8), on, { calm: true, done: 0, total: 2 })).toBeNull()
    expect(dueNudge(at(8), on, { calm: false, done: 0, total: 0 })).toBeNull()
    expect(dueNudge(at(8), undefined, { calm: false, done: 0, total: 2 })).toBeNull()
  })
  it('le texte ne parle jamais de « retard » ni d’« échec »', () => {
    for (const h of [8, 13, 20]) expect(dueNudge(at(h), on, { calm: false, done: 0, total: 4 })?.body).not.toMatch(/retard|échec|raté/i)
  })
})

describe('Interface : Journée calme et rappels', () => {
  it('bouton Journée calme, case des rappels inactive sans l’accord « Notifications », explications derrière (i)', () => {
    const upd = vi.fn(() => true)
    render(<CalmAndNudges S={DEF()} upd={upd} />)
    fireEvent.click(screen.getByRole('button', { name: /Activer la Journée calme/ })); expect(upd).toHaveBeenCalled()
    expect((screen.getByRole('checkbox', { name: /Rappels motivants \(08 h, 13 h, 20 h\)/ }) as HTMLInputElement).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'En savoir plus : Journée calme' })).toBeTruthy()
    expect(screen.queryByText(/votre série est gelée pendant 24 heures/)).toBeNull()
  })
})
