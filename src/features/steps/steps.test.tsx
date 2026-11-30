// Podomètre : saisie manuelle (validation de l'habitude à 10 000 pas), historique 7 jours, statistiques mensuelles réservées à Pro quand l'abonnement existe.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEF, addD, iso, today } from '../../lib'
import type { State } from '../../lib'
import { lastDays, monthly, setSteps } from './steps'
import { StepsCard, StepsHistory, TodayHabits } from './StepsCards'
import type { Entitlement } from '../billing/useEntitlement'
import type { Account } from '../auth/useAccount'

afterEach(() => cleanup())
const live = () => { let s = DEF(); const upd = vi.fn((f: (x: State) => void) => { const n: State = JSON.parse(JSON.stringify(s)); f(n); s = n; return true }); return { get: () => s, upd } }

describe('Règles', () => {
  it('10 000 pas valident l’habitude « 10 000 pas » ; valeurs aberrantes refusées', () => {
    const s = DEF()
    expect(setSteps(s, today(), 9_999)).toBe(true); expect(s.checks[today()] ?? []).not.toContain('h2')
    expect(setSteps(s, today(), 10_000)).toBe(true); expect(s.checks[today()]).toContain('h2')
    expect(setSteps(s, today(), -1)).toBe(false); expect(setSteps(s, today(), 1.5)).toBe(false); expect(setSteps(s, today(), 300_000)).toBe(false)
  })
  it('7 derniers jours (jours vides compris) et moyennes mensuelles', () => {
    const s = DEF(); s.steps = { [iso(addD(new Date(), -1))]: 5000, '2026-10-01': 12000, '2026-10-02': 8000 }
    const w = lastDays(s, 7); expect(w).toHaveLength(7); expect(w[6].day).toBe(today()); expect(w[5].n).toBe(5000); expect(w[6].n).toBeNull()
    expect(monthly(s).find(m => m.month === '2026-10')).toEqual({ month: '2026-10', avg: 10000, total: 20000, goalDays: 1, days: 2 })
  })
})

describe('Accueil : pas et habitudes du jour', () => {
  it('saisie en un geste ; message d’erreur clair ; explication derrière (i)', () => {
    const st = live()
    render(<StepsCard S={st.get()} upd={st.upd} />)
    fireEvent.change(screen.getByLabelText('Nombre de pas aujourd’hui'), { target: { value: '12 300' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer mes pas' }))
    expect(st.get().steps[today()]).toBe(12300); expect(st.get().checks[today()]).toContain('h2')
    fireEvent.change(screen.getByLabelText('Nombre de pas aujourd’hui'), { target: { value: 'beaucoup' } }); fireEvent.click(screen.getByRole('button', { name: 'Enregistrer mes pas' }))
    expect(screen.getByRole('alert').textContent).toMatch(/entre 0 et 200 000/)
    expect(screen.getByRole('button', { name: 'En savoir plus : Podomètre' })).toBeTruthy()
  })
  it('habitudes du jour cochables depuis l’accueil', () => {
    const st = live()
    render(<TodayHabits S={st.get()} upd={st.upd} />)
    fireEvent.click(screen.getByRole('button', { name: 'Prier le matin, aujourd’hui' }))
    expect(st.get().checks[today()]).toEqual(['h5'])
  })
})

describe('Historique : 7 jours en gratuit, complet en Pro', () => {
  const acc = { available: true } as Account
  const ent = (isPro: boolean): Entitlement => ({ status: 'ready', isPro, tier: isPro ? 'pro' : 'free', trialEndsAt: null, refresh: async () => isPro })
  it('gratuit avec abonnement disponible : paywall doux', () => {
    const pw = vi.fn()
    render(<StepsHistory S={DEF()} account={acc} ent={ent(false)} paywall={pw} />)
    fireEvent.click(screen.getByRole('button', { name: /Historique complet/ })); expect(pw).toHaveBeenCalledWith('steps_history')
  })
  it('Pro (ou mode 100 % local sans abonnement) : statistiques mensuelles', () => {
    const s = DEF(); s.steps = { '2026-10-01': 12000 }
    render(<StepsHistory S={s} account={acc} ent={ent(true)} paywall={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /Historique complet/ })); expect(screen.getByRole('table')).toBeTruthy()
    cleanup(); render(<StepsHistory S={s} />); fireEvent.click(screen.getByRole('button', { name: /Historique complet/ })); expect(screen.getByRole('table')).toBeTruthy()
  })
})
