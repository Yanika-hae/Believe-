// Coffre des prières : masquage (texte, libellés accessibles et recherche), déverrouillage par PIN, reverrouillage en arrière-plan, filtres.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { webcrypto } from 'node:crypto'
import { DEF } from '../../lib'
import type { Prayer, State } from '../../lib'
import PrayerWall from '../../Prayers'
import { setPin, removePin } from '../../pin'
import { filterPrayers, lockVault, unlockVault, vaultUnlocked } from './vault'

afterEach(() => { cleanup(); lockVault(); removePin(); vi.unstubAllGlobals() })
const P = (over: Partial<Prayer>): Prayer => ({ id: 'p' + Math.random().toString(36).slice(2, 7), t: 'Texte', c: '2026-11-01', a: null, ...over })
const wall = (): State => { const s = DEF(); s.prayers = [P({ t: 'Guérison de ma sœur Élise', h: true }), P({ t: 'Merci pour la journée', k: 'g' }), P({ t: 'Paix au travail', a: '2026-11-10' })]; return s }

describe('Filtres du mur', () => {
  it('recherche sans accents ni casse ; type ; état ; « Au coffre »', () => {
    const l = wall().prayers
    expect(filterPrayers(l, { q: 'MERCI', kind: 'all', status: 'all' }, true).map(x => x.t)).toEqual(['Merci pour la journée'])
    expect(filterPrayers(l, { q: 'elise', kind: 'all', status: 'all' }, true)).toHaveLength(1)
    expect(filterPrayers(l, { q: '', kind: 'g', status: 'all' }, true)).toHaveLength(1)
    expect(filterPrayers(l, { q: '', kind: 'all', status: 'answered' }, true).map(x => x.t)).toEqual(['Paix au travail'])
    expect(filterPrayers(l, { q: '', kind: 'all', status: 'vault' }, false)).toHaveLength(1)
  })
  it('coffre fermé : une prière masquée n’est jamais trouvée par son texte (aucune fuite par la recherche)', () => {
    expect(filterPrayers(wall().prayers, { q: 'elise', kind: 'all', status: 'all' }, false)).toEqual([])
  })
})

describe('Déverrouillage', () => {
  it('bon PIN : ouvert ; mauvais PIN : refusé ; passage en arrière-plan : refermé', async () => {
    vi.stubGlobal('crypto', webcrypto)
    await setPin('4821', 1, 1000)
    expect(await unlockVault('0000')).toMatchObject({ ok: false, reason: 'wrong' }); expect(vaultUnlocked()).toBe(false)
    expect(await unlockVault('4821')).toEqual({ ok: true }); expect(vaultUnlocked()).toBe(true)
    render(<PrayerWall S={wall()} upd={() => true} focus={false} />)
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(vaultUnlocked()).toBe(false)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })
  it('sans PIN défini : jamais présenté comme protégé', async () => {
    expect(await unlockVault('1234')).toEqual({ ok: false, reason: 'no_pin' })
    render(<PrayerWall S={wall()} upd={() => true} focus={false} />)
    expect(screen.getByText(/ne les protège pas/)).toBeTruthy()
  })
})

describe('Affichage d’une prière au coffre', () => {
  it('texte remplacé et flouté, absent des libellés des boutons ; lisible une fois le coffre ouvert', async () => {
    render(<PrayerWall S={wall()} upd={() => true} focus={false} />)
    expect(screen.queryByText(/Guérison/)).toBeNull()
    expect(document.body.innerHTML).not.toMatch(/Élise/)
    expect(screen.getByRole('button', { name: 'Supprimer : prière masquée' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Modifier : prière masquée/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Afficher les prières masquées' }))
    expect(screen.getByText('Guérison de ma sœur Élise')).toBeTruthy()
  })
  it('« Au coffre » bascule le masquage d’un élément', () => {
    const upd = vi.fn((f: (s: State) => void) => { const s = wall(); f(s); return true })
    render(<PrayerWall S={wall()} upd={upd} focus={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mettre au coffre : Merci pour la journée' }))
    expect(upd).toHaveBeenCalled()
  })
})
