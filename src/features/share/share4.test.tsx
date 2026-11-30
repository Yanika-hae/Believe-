// Lot 4 — carte d'évolution 9:16 et parrainage (côté application).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEF, today } from '../../lib'
import { CH, CW, evolutionOf, paintEvolution, rowsOfEvolution } from './evolution'
import { captureReferral, claimReferral, inviteLink, pendingReferral } from './referral'
import EvolutionPage from './EvolutionPage'

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks() })

const sample = () => {
  const s = DEF()
  s.ui.lionName = 'Zara'
  s.habits = [{ id: 'h1', n: 'Lire la Bible en secret', ic: '📖', cat: 'Esprit' } as never]
  s.checks[today()] = ['h1']
  return s
}

describe('Carte d’évolution', () => {
  it('ne contient que des données non sensibles (jamais le nom d’une habitude)', () => {
    const e = evolutionOf(sample()), rows = rowsOfEvolution(e)
    expect(rows[0]).toBe('Zara')
    expect(rows[1]).toMatch(/^Étape 1 sur 5 · Ruth$/)
    expect(e.streak).toBe(1)
    expect(JSON.stringify(e)).not.toMatch(/Bible en secret/)
  })
  it('format story 1080 × 1920 ; le texte peint vient des lignes de l’aperçu', () => {
    expect([CW, CH]).toEqual([1080, 1920])
    const texts: string[] = []
    const g = { addColorStop: () => undefined }
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, k) => k === 'fillText' ? (s: string) => { texts.push(s) } : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => g : () => undefined,
      set: () => true,
    }) as unknown as CanvasRenderingContext2D
    const e = evolutionOf(sample())
    paintEvolution(ctx, e, null)
    for (const r of rowsOfEvolution(e).slice(0, 3)) expect(texts).toContain(r)
    expect(texts.join(' ')).not.toMatch(/Bible en secret/)
  })
  it('page : aperçu affiché ; sans compte, l’invitation propose de se connecter', () => {
    render(<EvolutionPage S={sample()} upd={() => true} m={null} setM={() => undefined} sub="" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Mon évolution & Invitations' })).toBeTruthy()
    expect(screen.getByLabelText('Aperçu de la carte').textContent).toContain('Zara')
    expect(screen.getByText(/disponibles avec un compte/)).toBeTruthy()
  })
  it('navigateur sans dessin : message clair, aucune erreur', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    render(<EvolutionPage S={sample()} upd={() => true} m={null} setM={() => undefined} sub="" />)
    fireEvent.click(screen.getByRole('button', { name: 'Partager ma carte' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/ne sait pas dessiner/))
  })
})

describe('Parrainage (application)', () => {
  it('le code du lien est gardé (majuscules) et retiré de l’adresse ; un code malformé est ignoré', () => {
    const rs = vi.spyOn(history, 'replaceState')
    expect(captureReferral({ search: '?ref=ab12cd34', pathname: '/', hash: '#/4' })).toBe('AB12CD34')
    expect(rs).toHaveBeenCalledWith(null, '', '/#/4')
    expect(captureReferral({ search: '?ref=<script>', pathname: '/', hash: '' })).toBe('AB12CD34')
    expect(pendingReferral()).toBe('AB12CD34')
  })
  it('lien d’invitation', () => {
    expect(inviteLink('AB12CD34', 'https://app.believe.example/')).toBe('https://app.believe.example/?ref=AB12CD34')
  })
  const sbWith = (data: unknown, error: unknown = null) => ({ functions: { invoke: vi.fn(async () => ({ data, error })) } }) as unknown as SupabaseClient
  it('récompense : le code est consommé', async () => {
    localStorage.setItem('believe:ref', 'AB12CD34')
    const sb = sbWith({ ok: true, days: 14 })
    expect(await claimReferral(sb, 'AB12CD34')).toEqual({ kind: 'rewarded', days: 14 })
    expect(pendingReferral()).toBeNull()
  })
  it('refus définitif (corps de la réponse 409) : code effacé ; panne réseau : code gardé pour réessayer', async () => {
    localStorage.setItem('believe:ref', 'AB12CD34')
    const ctx = new Response(JSON.stringify({ ok: false, code: 'already_referred' }), { status: 409 })
    expect(await claimReferral(sbWith(null, { context: ctx }), 'AB12CD34')).toEqual({ kind: 'refused', code: 'already_referred' })
    expect(pendingReferral()).toBeNull()
    localStorage.setItem('believe:ref', 'AB12CD34')
    expect(await claimReferral(sbWith(null, new Error('network')), 'AB12CD34')).toEqual({ kind: 'error' })
    expect(pendingReferral()).toBe('AB12CD34')
  })
})
