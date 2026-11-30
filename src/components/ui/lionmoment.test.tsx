// Célébration du Lion : une fois par jour, seulement au passage à « toutes les habitudes faites ».
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { LionMoment, celebrateDay, completesDay } from './LionMoment'

afterEach(() => cleanup())

describe('Moment de célébration', () => {
  it('détecte le passage à une journée complète (et seulement lui)', () => {
    expect(completesDay(['a', 'b'], ['a'], ['a', 'b'])).toBe(true)
    expect(completesDay(['a', 'b'], ['a', 'b'], ['a', 'b'])).toBe(false)
    expect(completesDay(['a', 'b'], ['a', 'b'], ['a'])).toBe(false)
    expect(completesDay([], [], [])).toBe(false)
  })
  it('le Lion célèbre une fois par jour', () => {
    render(<LionMoment />)
    act(() => { celebrateDay('2026-11-30') })
    expect(screen.getByText(/Journée complète/)).toBeTruthy()
    expect(screen.getByRole('img', { name: /danse de joie/ })).toBeTruthy()
    act(() => { screen.getByRole('button', { name: 'Continuer' }).click() })
    act(() => { celebrateDay('2026-11-30') })
    expect(screen.queryByText(/Journée complète/)).toBeNull()
  })
})
