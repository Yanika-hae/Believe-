// Scanner : machine à états de la caméra (refus ponctuel, refus permanent, absence de caméra), alternatives toujours disponibles, codes-barres.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEF } from '../../lib'
import ScannerPage from './ScannerPage'
import { INITIAL, eventForCameraError, scanReducer, validBarcode } from './machine'
import type { Account } from '../auth/useAccount'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined }); Object.defineProperty(navigator, 'permissions', { configurable: true, value: undefined }) })

describe('Machine à états', () => {
  it('prompt → requesting → granted → captured → analyzing → result', () => {
    let s = INITIAL
    for (const e of [{ type: 'REQUEST' }, { type: 'GRANTED' }, { type: 'CAPTURED' }, { type: 'ANALYZE' }, { type: 'DONE' }] as const) s = scanReducer(s, e)
    expect(s).toEqual({ cam: 'granted', phase: 'result', error: null })
  })
  it('refus ponctuel : on peut redemander ; refus permanent ou pas de caméra : plus de demande (réglages ou alternative)', () => {
    const d = scanReducer(INITIAL, { type: 'REFUSED', permanent: false }); expect(scanReducer(d, { type: 'REQUEST' }).cam).toBe('requesting')
    const p = scanReducer(INITIAL, { type: 'REFUSED', permanent: true }); expect(scanReducer(p, { type: 'REQUEST' }).cam).toBe('permanently_denied')
    const u = scanReducer(INITIAL, { type: 'NO_CAMERA' }); expect(scanReducer(u, { type: 'REQUEST' }).cam).toBe('unavailable')
  })
  it('erreurs de caméra traduites', () => {
    expect(eventForCameraError('NotAllowedError', 'prompt')).toEqual({ type: 'REFUSED', permanent: false })
    expect(eventForCameraError('NotAllowedError', 'denied')).toEqual({ type: 'REFUSED', permanent: true })
    expect(eventForCameraError('NotFoundError', null)).toEqual({ type: 'NO_CAMERA' })
    expect(eventForCameraError('NotReadableError', null)).toMatchObject({ type: 'FAILED' })
  })
  it('codes-barres : clé de contrôle vérifiée', () => {
    expect(validBarcode('3017620422003')).toBe(true); expect(validBarcode('96385074')).toBe(true)
    expect(validBarcode('3017620422004')).toBe(false); expect(validBarcode('12345')).toBe(false); expect(validBarcode('30176204220a3')).toBe(false)
  })
})

describe('Écran du scanner', () => {
  const acc = { available: true, session: { user: { id: 'u' } }, migration: null, signIn: async () => null, signOut: async () => undefined } as unknown as Account
  const mount = () => render(<ScannerPage S={DEF()} upd={() => true} m={null} setM={() => undefined} sub="" account={acc} paywall={vi.fn()} />)

  it('avant toute demande : explication et bouton, la galerie reste proposée', () => {
    mount()
    expect(screen.getByRole('button', { name: /Activer la caméra/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Importer depuis la galerie/ })).toBeTruthy()
  })
  it('refus permanent : écran explicatif vers les réglages + alternative immédiate', async () => {
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => ({ state: 'denied' }) } })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }) } } })
    mount(); await act(async () => { await Promise.resolve() })
    expect(screen.getByText(/La caméra est bloquée pour Believe/)).toBeTruthy()
    expect(screen.getByText(/Autorisez la caméra, puis revenez ici/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Activer la caméra/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Importer depuis la galerie/ })).toBeTruthy()
  })
  it('refus ponctuel : message et « Réessayer »', async () => {
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => ({ state: 'prompt' }) } })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }) } } })
    mount(); fireEvent.click(screen.getByRole('button', { name: /Activer la caméra/ })); await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
  })
  it('pas de caméra : alternative ; mode code-barres : saisie manuelle avec contrôle', async () => {
    mount(); fireEvent.click(screen.getByRole('button', { name: /Activer la caméra/ })); await act(async () => { await Promise.resolve() })
    expect(screen.getByText(/Aucune caméra n’est disponible/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Code-barres' }))
    fireEvent.change(screen.getByLabelText(/Saisir le code-barres/), { target: { value: '3017620422004' } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyser' }))
    expect(screen.getByRole('alert').textContent).toMatch(/ne semble pas valide/)
  })
  it('aucune mention technique interdite à l’écran', () => {
    mount(); expect(document.body.textContent).not.toMatch(/généré par IA|crédit|prompt/i)
  })
})
