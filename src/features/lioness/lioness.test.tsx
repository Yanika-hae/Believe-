// La lionne : croissance selon la progression réelle, répliques selon le moment, interventions (bulle, journée complète, nouveau palier).
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { DEF, addD, iso } from '../../lib'
import { Lion, LION_STATES } from '../../components/ui/Lion'
import { LionMoment, celebrateLevel, lionSay } from '../../components/ui/LionMoment'
import { STAGES, nextStep, stageOf, xpFrom } from './growth'
import { homeMoment, line, type Moment } from './voice'

afterEach(() => cleanup())

describe('Croissance : lionceau → jeune lionne → lionne → reine', () => {
  it('points calculés sur les données réelles (habitudes, pas, prières, quiz, livres, semaines réussies)', () => {
    const s = DEF()
    expect(xpFrom(s)).toBe(0)
    s.checks = { [iso(addD(new Date(), -1))]: ['h1', 'h2'], [iso(new Date())]: ['h1'] }
    s.steps = { '2026-11-01': 12000, '2026-11-02': 4000 }
    s.prayers = [{ id: 'p1', t: 'x', c: '2026-11-01', a: '2026-11-03' }]
    expect(xpFrom(s)).toBe(3 * 10 + 15 + 5 + 10)
  })
  it('paliers et progression', () => {
    expect([0, 149, 150, 599, 600, 1499, 1500, 9999].map(stageOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
    expect(nextStep(375)).toEqual({ stage: 1, next: 2, pct: 50, left: 225 })
    expect(nextStep(2000)).toEqual({ stage: 3, next: null, pct: 100, left: 0 })
    expect(STAGES.map(x => x.name)).toEqual(['Lionceau', 'Jeune lionne', 'Lionne', 'Reine'])
  })
  it('la reine porte sa couronne ; le lionceau, non ; chaque humeur reste disponible à chaque palier', () => {
    const { container, rerender } = render(<Lion state="idle_welcome" stage={0} />)
    expect(container.querySelector('.lion-crown')).toBeNull()
    rerender(<Lion state="idle_welcome" stage={3} />); expect(container.querySelector('.lion-crown')).not.toBeNull()
    for (const st of LION_STATES) { rerender(<Lion state={st} stage={3} />); expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/lionne/) }
  })
})

describe('Voix de la lionne', () => {
  const base = { hour: 9, done: 0, total: 3, streak: 4, calm: false, daysAway: 1, firstDay: false }
  it('priorités : premier jour, retour, journée calme, tout fait, nuit, série en danger le soir, puis l’heure', () => {
    expect(homeMoment({ ...base, firstDay: true })).toBe('first_day')
    expect(homeMoment({ ...base, daysAway: 5 })).toBe('comeback')
    expect(homeMoment({ ...base, calm: true })).toBe('calm_day')
    expect(homeMoment({ ...base, done: 3 })).toBe('all_done')
    expect(homeMoment({ ...base, hour: 23 })).toBe('night')
    expect(homeMoment({ ...base, hour: 19 })).toBe('streak_risk')
    expect(homeMoment({ ...base, hour: 19, streak: 0 })).toBe('evening')
    expect(homeMoment(base)).toBe('morning'); expect(homeMoment({ ...base, hour: 15 })).toBe('afternoon')
  })
  it('réplique stable dans la journée, variable sur `{n}` ; jamais culpabilisante ni technique', () => {
    expect(line('morning', '2026-11-30', {}, 'fr')).toBe(line('morning', '2026-11-30', {}, 'fr'))
    expect(line('streak_risk', 'x', { n: 6 }, 'fr')).toMatch(/6 jours/)
    expect(line('streak_risk', 'x', { n: 6 }, 'en')).toMatch(/6-day/)
    const all: Moment[] = ['morning', 'afternoon', 'evening', 'night', 'streak_risk', 'all_done', 'comeback', 'calm_day', 'first_day', 'habit_checked', 'level_up', 'steps_goal']
    for (const m of all) for (let i = 0; i < 12; i++) for (const l of ['fr', 'en'] as const) expect(line(m, 'seed' + i, { n: 3 }, l)).not.toMatch(/échec|honte|nul\b|paresse|IA\b|failure|lazy|shame/i)
  })
})

describe('Interventions', () => {
  it('bulle éphémère après une action', () => {
    render(<LionMoment />)
    act(() => { lionSay('Bien joué !') })
    expect(screen.getByRole('status').textContent).toContain('Bien joué !')
  })
  it('nouveau palier : « Je grandis grâce à toi ! » avec le nom du palier', () => {
    render(<LionMoment />)
    act(() => { celebrateLevel(3) })
    expect(screen.getByText('Je grandis grâce à toi !')).toBeTruthy(); expect(screen.getByText(/Reine, la reine couronnée/)).toBeTruthy()
  })
})
