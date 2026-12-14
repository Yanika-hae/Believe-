// Écran d'entrée : 18 ans ou plus, quatre documents, avec ou sans compte, toutes les hypothèses.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AccessGate from './AccessGate'
import { GATE_KEY, MINOR_KEY, MINOR_LOCK_MS, ageVerdict, gateOutdated, lockMinor, markSynced, minorLockLeft, parseAge, readGate, writeGate } from './gate'
import type { Account } from '../auth/useAccount'

const acc = (over: Partial<Account> = {}): Account => ({ available: true, session: null, migration: null, signIn: vi.fn(async () => null), signOut: vi.fn(async () => undefined), ...over })
const boxes = () => screen.getAllByRole('checkbox')
const checkAll = () => boxes().forEach(b => fireEvent.click(b))
const age = (v: string) => fireEvent.change(screen.getByLabelText('Ton âge'), { target: { value: v } })
beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('Âge et documents (logique)', () => {
  it('âge : entier de 1 à 120 ; 18 ou plus = majeure ; « 18 ans » toléré', () => {
    expect([parseAge('18'), parseAge(' 25 ans '), parseAge('17'), parseAge('abc'), parseAge('1.5'), parseAge('0'), parseAge('121'), parseAge('')]).toEqual([18, 25, 17, null, null, null, null, null])
    expect([ageVerdict('17'), ageVerdict('18'), ageVerdict('99'), ageVerdict('x')]).toEqual(['minor', 'adult', 'adult', 'invalid'])
  })
  it('accord : quatre documents, version courante, sans âge enregistré ; une autre version ou un accord incomplet ne suffit pas', () => {
    expect(readGate()).toBeNull()
    const r = writeGate(); expect(r.docs).toHaveLength(4); expect(Object.keys(r).sort()).toEqual(['adult', 'at', 'docs', 'synced', 'v'])
    expect(readGate()?.adult).toBe(true); expect(markSynced()?.synced).toBe(true)
    localStorage.setItem(GATE_KEY, JSON.stringify({ ...r, v: 'ancienne version' })); expect(readGate()).toBeNull(); expect(gateOutdated()).toBe(true)
    localStorage.setItem(GATE_KEY, JSON.stringify({ ...r, docs: ['cgu_cgv'] })); expect(readGate()).toBeNull()
    localStorage.setItem(GATE_KEY, JSON.stringify({ ...r, adult: false })); expect(readGate()).toBeNull()
    localStorage.setItem(GATE_KEY, '{pas du json'); expect(readGate()).toBeNull()
  })
  it('verrou « moins de 18 ans » : 24 heures, puis levé', () => {
    const t = 1_000_000; lockMinor(t)
    expect(minorLockLeft(t + 1000)).toBeGreaterThan(MINOR_LOCK_MS - 2000); expect(minorLockLeft(t + MINOR_LOCK_MS + 1)).toBe(0); expect(localStorage.getItem(MINOR_KEY)).toBeNull()
  })
})

describe('Écran d’entrée', () => {
  it('cases jamais pré-cochées ; boutons inactifs tant que l’âge et les quatre cases manquent', () => {
    render(<AccessGate account={acc()} checking={false} onAccepted={() => undefined} />)
    expect(boxes()).toHaveLength(4); expect(boxes().every(b => !(b as HTMLInputElement).checked)).toBe(true)
    const go = screen.getByRole('button', { name: 'Accepter et continuer' }) as HTMLButtonElement
    expect(go.disabled).toBe(true)
    age('30'); expect(go.disabled).toBe(true)
    boxes().slice(0, 3).forEach(b => fireEvent.click(b)); expect(go.disabled).toBe(true)
    fireEvent.click(boxes()[3]); expect(go.disabled).toBe(false)
    for (const n of ['Accepter et continuer avec Google', 'Accepter et continuer avec Apple']) expect((screen.getByRole('button', { name: n }) as HTMLButtonElement).disabled).toBe(false)
  })
  it('majeure, sans compte : accord enregistré (sans âge) et accès', () => {
    const done = vi.fn()
    render(<AccessGate account={acc()} checking={false} onAccepted={done} />)
    age('18'); checkAll(); fireEvent.click(screen.getByRole('button', { name: 'Accepter et continuer' }))
    expect(done).toHaveBeenCalledTimes(1); expect(readGate()).toMatchObject({ adult: true, synced: false }); expect(localStorage.getItem(GATE_KEY)).not.toMatch(/"age"|birth/)
  })
  it('moins de 18 ans : accès fermé, rien enregistré, verrou sur l’appareil', () => {
    const done = vi.fn()
    render(<AccessGate account={acc()} checking={false} onAccepted={done} />)
    age('17'); checkAll(); fireEvent.click(screen.getByRole('button', { name: 'Accepter et continuer' }))
    expect(done).not.toHaveBeenCalled(); expect(readGate()).toBeNull()
    expect(screen.getByRole('heading', { name: /réservé aux personnes de 18 ans ou plus/ })).toBeTruthy(); expect(minorLockLeft()).toBeGreaterThan(0)
    cleanup(); render(<AccessGate account={acc()} checking={false} onAccepted={done} />) // réouverture : toujours fermé
    expect(screen.getByRole('heading', { name: /réservé aux personnes de 18 ans ou plus/ })).toBeTruthy(); expect(screen.queryByLabelText('Ton âge')).toBeNull()
  })
  it('âge illisible : message, pas d’accès', () => {
    const done = vi.fn()
    render(<AccessGate account={acc()} checking={false} onAccepted={done} />)
    age('dix-huit'); checkAll(); fireEvent.click(screen.getByRole('button', { name: 'Accepter et continuer' }))
    expect(screen.getByRole('alert').textContent).toMatch(/nombre entier/); expect(done).not.toHaveBeenCalled(); expect(readGate()).toBeNull()
  })
  it('Google / Apple : l’accord est enregistré AVANT la connexion ; échec de connexion : on peut continuer sans compte', async () => {
    const signIn = vi.fn(async () => 'La connexion n’a pas pu démarrer.')
    const done = vi.fn()
    render(<AccessGate account={acc({ signIn })} checking={false} onAccepted={done} />)
    age('40'); checkAll(); fireEvent.click(screen.getByRole('button', { name: 'Accepter et continuer avec Google' }))
    await waitFor(() => expect(signIn).toHaveBeenCalledWith('google')); expect(readGate()).not.toBeNull()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/continuer sans compte/))
    fireEvent.click(screen.getByRole('button', { name: 'Accepter et continuer' })); expect(done).toHaveBeenCalled()
  })
  it('« J’ai déjà un compte » : connexion sans case à cocher (l’accord existant est repris côté serveur)', async () => {
    const signIn = vi.fn(async () => null)
    render(<AccessGate account={acc({ signIn })} checking={false} onAccepted={() => undefined} />)
    fireEvent.click(screen.getByText('J’ai déjà un compte')); fireEvent.click(screen.getByRole('button', { name: 'Me connecter avec Apple' }))
    await waitFor(() => expect(signIn).toHaveBeenCalledWith('apple')); expect(readGate()).toBeNull()
  })
  it('compte déjà connecté sans accord : pas de boutons Google / Apple, accord puis envoi au serveur par le hook', () => {
    const session = { user: { id: 'u1', email: 'a@b.c' } } as unknown as Account['session']
    render(<AccessGate account={acc({ session })} checking={false} onAccepted={() => undefined} />)
    expect(screen.queryByRole('button', { name: /avec Google/ })).toBeNull(); expect(screen.getByText(/Connectée avec a@b\.c/)).toBeTruthy()
  })
  it('conditions mises à jour : message dédié ; refus : rien ne s’ouvre ; lecture d’un document', async () => {
    localStorage.setItem(GATE_KEY, JSON.stringify({ v: 'ancienne', at: 'x', adult: true, docs: ['cgu_cgv', 'confidentialite', 'ia', 'rgpd'], synced: true }))
    render(<AccessGate account={acc()} checking={false} onAccepted={() => undefined} />)
    expect(screen.getByRole('status').textContent).toMatch(/mises à jour/)
    fireEvent.click(screen.getByRole('button', { name: /Lire : Usage de l’intelligence artificielle/ }))
    await waitFor(() => expect(screen.getByText(/Transparence sur l’intelligence artificielle/)).toBeTruthy())
    cleanup(); render(<AccessGate account={acc()} checking={false} onAccepted={() => undefined} />)
    fireEvent.click(screen.getByRole('button', { name: 'Je refuse' }))
    expect(screen.getByRole('heading', { name: /Sans ton accord/ })).toBeTruthy()
  })
})
