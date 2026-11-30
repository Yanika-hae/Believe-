// La lionne : croissance selon la progression réelle, répliques selon le moment, interventions (bulle, journée complète, nouveau palier).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { DEF, addD, iso, today } from '../../lib'
import { Lion, LION_EMOTIONS, LION_STATES } from '../../components/ui/Lion'
import { useLionLife } from './life'
import { renderHook } from '@testing-library/react'
import { LionMoment, celebrateLevel, lionSay } from '../../components/ui/LionMoment'
import { STAGES, cleanLionName, domainXp, nextStep, stageOf, xpFrom } from './growth'
import { DailyGrowth } from './Journey'
import { homeMoment, line, type Moment } from './voice'

afterEach(() => cleanup())

describe('Chemin : Ruth → Marthe et Marie → Débora → la femme vertueuse → Esther', () => {
  it('points répartis entre esprit, corps, intelligence, soin et œuvre, sur les données réelles', () => {
    const s = DEF()
    expect(xpFrom(s)).toBe(0)
    s.checks = { [iso(addD(new Date(), -1))]: ['h1', 'h5'], [iso(new Date())]: ['h4'] } // sport, prière, apprendre
    s.steps = { '2026-11-01': 12000, '2026-11-02': 4000 }
    s.prayers = [{ id: 'p1', t: 'x', c: '2026-11-01', a: '2026-11-03' }, { id: 'g1', t: 'Merci', c: '2026-11-01', a: null, k: 'g' }]
    s.tasks = [{ id: 't1', t: 'Devis', imp: true, due: null, done: true, p: 1 }]
    expect(domainXp(s)).toEqual({ esprit: 10 + 5 + 10, corps: 10 + 15, intelligence: 10, soin: 5, oeuvre: 5 })
    expect(xpFrom(s)).toBe(70)
  })
  it('étapes, figures bibliques et références', () => {
    expect([0, 149, 150, 449, 450, 999, 1000, 1999, 2000].map(stageOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4])
    expect(nextStep(300)).toEqual({ stage: 1, next: 2, pct: 50, left: 150 })
    expect(nextStep(5000)).toEqual({ stage: 4, next: null, pct: 100, left: 0 })
    expect(STAGES.map(x => x.name)).toEqual(['Ruth', 'Marthe et Marie', 'Débora', 'La femme vertueuse', 'Esther'])
    expect(STAGES.map(x => x.ref)).toEqual(['Ruth 1 à 4', 'Luc 10, 38 à 42', 'Juges 4 et 5', 'Proverbes 31, 10 à 31', 'Esther 4, 14'])
  })
  it('prénom de la lionne : lettres uniquement, 20 caractères', () => {
    expect(cleanLionName('  Grâce  ')).toBe('Grâce'); expect(cleanLionName('Anne-Marie')).toBe('Anne-Marie')
    expect(cleanLionName('<script>')).toBeNull(); expect(cleanLionName('')).toBeNull(); expect(cleanLionName('a'.repeat(21))).toBeNull()
  })
  it('dessin d’un seul tenant ; couronne façon 👑 seulement pour Esther ; humeurs disponibles à chaque étape', () => {
    const { container, rerender } = render(<Lion state="idle_welcome" stage={0} />)
    expect(container.querySelector('.lion-crown')).toBeNull()
    rerender(<Lion state="idle_welcome" stage={3} />); expect(container.querySelector('.lion-crown')).toBeNull()
    rerender(<Lion state="idle_welcome" stage={4} />); expect(container.querySelector('.lion-crown')).not.toBeNull()
    for (const st of LION_STATES) { rerender(<Lion state={st} stage={4} />); expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Grâce /) }
  })
})

describe('Jauge du jour', () => {
  const mk = () => { const s = DEF(); s.checks = { [iso(addD(new Date(), -1))]: ['h1', 'h2'] }; s.ui.growXp = 0; return s }
  it('visible à la première visite du jour avec les points gagnés, puis disparaît (une fois par jour)', () => {
    let s = mk()
    const upd = (f: (x: typeof s) => void) => { const n = JSON.parse(JSON.stringify(s)); f(n); s = n; return true }
    const { rerender } = render(<DailyGrowth S={s} upd={upd} onOpen={() => undefined} />)
    expect(screen.getByLabelText('20 points gagnés')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Progression vers Marthe et Marie' })).toBeTruthy()
    vi.useFakeTimers(); act(() => { screen.getByRole('button', { name: 'Continuer' }).click(); vi.advanceTimersByTime(400) }); vi.useRealTimers()
    expect(s.ui.growSeen).toBe(today()); expect(s.ui.growXp).toBe(20)
    rerender(<DailyGrowth S={s} upd={upd} onOpen={() => undefined} />)
    expect(screen.queryByRole('progressbar')).toBeNull()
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
  it('nouvelle étape : « Je grandis grâce à toi ! » avec la figure et sa vertu', () => {
    render(<LionMoment />)
    act(() => { celebrateLevel(4) })
    expect(screen.getByText('Je grandis grâce à toi !')).toBeTruthy(); expect(screen.getByText(/Esther, le courage d’une reine/)).toBeTruthy()
  })
})

describe('Mascotte vivante', () => {
  it('5 émotions en plus des 5 humeurs, chacune avec son libellé (prénom) et sa chorégraphie', () => {
    expect(LION_EMOTIONS).toEqual(['dance', 'love', 'surprised', 'proud', 'wink'])
    for (const st of LION_EMOTIONS) {
      const { container, unmount } = render(<Lion state={st} stage={2} />)
      expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Grâce /)
      expect(container.querySelector('svg')?.getAttribute('class')).toContain('lion--' + st)
      unmount()
    }
    const { container } = render(<Lion state="love" />); expect(container.querySelector('.lion-loveeyes')).toBeTruthy()
  })
  it('émotions spontanées de temps en temps, retour à l’humeur du moment ; jamais pendant le sommeil', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ b }) => useLionLife(b, { every: [1000, 1000], hold: 500 }), { initialProps: { b: 'idle_welcome' as const } as { b: 'idle_welcome' | 'rest_evening' } })
    expect(result.current.state).toBe('idle_welcome')
    act(() => { vi.advanceTimersByTime(1000) }); expect(result.current.state).not.toBe('idle_welcome')
    act(() => { vi.advanceTimersByTime(500) }); expect(result.current.state).toBe('idle_welcome')
    rerender({ b: 'rest_evening' }); act(() => { vi.advanceTimersByTime(5000) }); expect(result.current.state).toBe('rest_evening')
    act(() => { result.current.poke('love') }); expect(result.current.state).toBe('love')
    vi.useRealTimers()
  })
})
