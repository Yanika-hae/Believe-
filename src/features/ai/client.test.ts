// Client du Compagnon et du scanner : états d'interface (réponse, paywall, hors ligne, erreur) sans détail technique.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { analyzeScan, consultCompanion } from './client'

afterEach(() => vi.restoreAllMocks())
const sb = (r: { data: unknown; error: unknown }) => ({ functions: { invoke: vi.fn(async () => r) } }) as unknown as SupabaseClient & { functions: { invoke: ReturnType<typeof vi.fn> } }
const httpErr = (status: number, body: unknown) => ({ context: { status, json: async () => body } })

describe('Compagnon Believe', () => {
  it('réponse normale ou de secours : même affichage', async () => {
    for (const degraded of [false, true]) {
      const r = await consultCompanion(sb({ data: { ok: true, reply: 'Bonjour', detail: 'condensed', remaining: 4, degraded }, error: null }), { message: 'Salut' })
      expect(r).toEqual({ kind: 'reply', text: 'Bonjour', detail: 'condensed', remaining: 4 })
    }
  })
  it('limite gratuite → paywall ; réseau coupé → hors ligne ; erreur serveur → message neutre', async () => {
    expect(await consultCompanion(sb({ data: null, error: httpErr(429, { ok: false, code: 'daily_limit', upgrade: true }) }), { message: 'x' })).toEqual({ kind: 'upgrade' })
    expect(await consultCompanion(sb({ data: null, error: { message: 'Failed to fetch' } }), { message: 'x' })).toEqual({ kind: 'offline' })
    expect(await consultCompanion(sb({ data: null, error: httpErr(500, null) }), { message: 'x' })).toEqual({ kind: 'error' })
  })
  it('message vide refusé avant tout envoi', async () => {
    const c = sb({ data: null, error: null })
    expect(await consultCompanion(c, { message: '   ' })).toEqual({ kind: 'error' })
    expect(c.functions.invoke).not.toHaveBeenCalled()
  })
})

describe('Scanner', () => {
  it('code-barres : fiche produit ; inconnu ; limite gratuite', async () => {
    const product = { type: 'product', data: { name: 'Riz', brand: null, nutriscore: 'a', per100g: { kcal: 350, protein: 7, carbs: 77, sugars: 0.3, fat: 0.6, salt: 0 } } }
    expect(await analyzeScan(sb({ data: { ok: true, remaining: 2, result: product }, error: null }), { kind: 'barcode', code: '3017620422003' })).toEqual({ kind: 'result', result: product, remaining: 2 })
    expect(await analyzeScan(sb({ data: null, error: httpErr(404, { ok: false, code: 'product_not_found' }) }), { kind: 'barcode', code: '3017620422003' })).toEqual({ kind: 'not_found' })
    expect(await analyzeScan(sb({ data: null, error: httpErr(429, { ok: false, code: 'daily_limit', upgrade: true }) }), { kind: 'barcode', code: '3017620422003' })).toEqual({ kind: 'upgrade' })
  })
  it('réponse du serveur hors contrat : erreur neutre (jamais de valeur inventée affichée)', async () => {
    expect(await analyzeScan(sb({ data: { ok: true, remaining: 1, result: { type: 'nutrition', data: { dish: 'x' } } }, error: null }), { kind: 'barcode', code: '12345678' })).toEqual({ kind: 'error' })
  })
})
