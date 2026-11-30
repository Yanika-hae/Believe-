// Espace Pro : planning de la semaine (tâches datées par jour) et ajout rapide.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEF, addD, iso, today } from '../../lib'
import type { State } from '../../lib'
import { WeekCalendar, quickTask, weekPlan } from './WeekCalendar'

afterEach(() => cleanup())

describe('Planning de la semaine', () => {
  it('7 jours à partir d’aujourd’hui, tâches triées par heure ; sans date ou hors semaine : absentes', () => {
    const d1 = iso(addD(new Date(), 1))
    const tasks = [
      { id: 'a', t: 'Après-midi', imp: false, due: d1 + 'T15:00', done: false, p: null },
      { id: 'b', t: 'Matin', imp: false, due: d1 + 'T08:30', done: false, p: null },
      { id: 'c', t: 'Sans date', imp: false, due: null, done: false, p: null },
      { id: 'd', t: 'Lointaine', imp: false, due: iso(addD(new Date(), 20)) + 'T09:00', done: false, p: null },
    ] as State['tasks']
    const w = weekPlan(tasks)
    expect(w).toHaveLength(7); expect(w[0].day).toBe(today())
    expect(w[1].items.map(t => t.t)).toEqual(['Matin', 'Après-midi'])
    expect(w.flatMap(x => x.items).map(t => t.id).sort()).toEqual(['a', 'b'])
  })
  it('ajout rapide : intitulé, jour et heure exigés ; tâche créée dans la liste commune', () => {
    expect(quickTask('  ', today(), '09:00', 30)).toBeNull(); expect(quickTask('RDV', today(), '9h', 30)).toBeNull()
    const t = quickTask('RDV dentiste', iso(addD(new Date(), 2)), '10:15', 30)
    expect(t).toMatchObject({ t: 'RDV dentiste', imp: false, done: false, p: null }); expect(t?.due?.endsWith('T10:15')).toBe(true); expect(t?.r).toBeUndefined()
    let s = DEF(); const upd = vi.fn((f: (x: State) => void) => { const n: State = JSON.parse(JSON.stringify(s)); f(n); s = n; return true })
    render(<WeekCalendar S={s} upd={upd} />)
    fireEvent.change(screen.getByLabelText('Intitulé du rendez-vous'), { target: { value: 'Point équipe' } }); fireEvent.click(screen.getByRole('button', { name: /Planifier/ }))
    expect(s.tasks.map(x => x.t)).toEqual(['Point équipe'])
  })
})
