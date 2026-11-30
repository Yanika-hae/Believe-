// @vitest-environment node
// Couche IA serveur : modèle principal puis de secours, réponses de secours silencieuses, contrats Zod, vocabulaire produit.
import { describe, expect, it, vi } from 'vitest'
import { generate, readResponse } from '../functions/_shared/gemini.ts'
import { limitFrom } from '../functions/_shared/env.ts'
import {
  blockedReply, companionSystem, ConsultRequest, fallbackReply, NutritionAnalysis, OutfitAnalysis, productFromOff, ScanRequest, themeOf,
} from '../functions/_shared/companion.ts'

const ok = (text: string, tokens = 42) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: { totalTokenCount: tokens } }), { status: 200 })
const req = { system: 's', contents: [{ role: 'user' as const, parts: [{ text: 'Bonjour' }] }], maxOutputTokens: 100 }
const base = { apiKey: 'k-secret', primary: 'model-a', fallback: 'model-b' }

describe('Gemini : principal, secours, erreurs', () => {
  it('réponse du modèle principal, clé dans l’en-tête et jamais dans l’adresse', async () => {
    const f = vi.fn(async () => ok('Salut'))
    const r = await generate(req, { ...base, fetchImpl: f as unknown as typeof fetch })
    expect(r).toEqual({ ok: true, text: 'Salut', model: 'model-a', tokens: 42 })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/models/model-a:generateContent'); expect(url).not.toContain('k-secret')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k-secret')
  })

  it.each([[503], [429], [404], [408]])('erreur %i du principal : bascule silencieuse sur le modèle de secours', async status => {
    const f = vi.fn().mockResolvedValueOnce(new Response('{}', { status })).mockResolvedValueOnce(ok('Depuis le secours'))
    const r = await generate(req, { ...base, fetchImpl: f as unknown as typeof fetch })
    expect(r).toMatchObject({ ok: true, text: 'Depuis le secours', model: 'model-b' })
  })

  it('réseau coupé sur les deux modèles : indisponible (jamais d’exception)', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('network'))
    expect(await generate(req, { ...base, fetchImpl: f as unknown as typeof fetch })).toEqual({ ok: false, reason: 'unavailable' })
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('clé refusée : « config » sans réessayer ; clé ou modèle absents : « config » sans appel', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 403 }))
    expect(await generate(req, { ...base, fetchImpl: f as unknown as typeof fetch })).toEqual({ ok: false, reason: 'config' })
    expect(f).toHaveBeenCalledTimes(1)
    const g = vi.fn()
    expect(await generate(req, { apiKey: undefined, primary: 'm', fetchImpl: g as unknown as typeof fetch })).toEqual({ ok: false, reason: 'config' })
    expect(await generate(req, { apiKey: 'k', primary: 'bad model/../x', fetchImpl: g as unknown as typeof fetch })).toEqual({ ok: false, reason: 'config' })
    expect(g).not.toHaveBeenCalled()
  })

  it('contenu bloqué par le filtre : « blocked », sans tenter le secours', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }), { status: 200 }))
    expect(await generate(req, { ...base, fetchImpl: f as unknown as typeof fetch })).toEqual({ ok: false, reason: 'blocked' })
    expect(f).toHaveBeenCalledTimes(1)
    expect(readResponse({ candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }] }, 'm')).toEqual({ ok: false, reason: 'blocked' })
  })

  it('réponse vide ou illisible : indisponible', () => {
    expect(readResponse({ candidates: [{ content: { parts: [{ text: '  ' }] } }] }, 'm')).toEqual({ ok: false, reason: 'unavailable' })
    expect(readResponse('n’importe quoi', 'm')).toEqual({ ok: false, reason: 'unavailable' })
  })
})

describe('Compagnon Believe', () => {
  it('consignes : tous les thèmes, clause non médicale, orientation 3114, détail selon l’offre', () => {
    const free = companionSystem({ isPro: false, locale: 'fr' }), pro = companionSystem({ isPro: true, locale: 'fr' })
    for (const s of [free, pro]) { expect(s).toMatch(/TOUS les sujets/); expect(s).toMatch(/aucun diagnostic/); expect(s).toMatch(/3114/) }
    expect(free).toMatch(/120 mots/); expect(pro).toMatch(/400 mots/)
    expect(companionSystem({ isPro: false, locale: 'en' })).toMatch(/English/)
  })

  it('réponses de secours par thème, sans vocabulaire technique interdit', () => {
    expect(themeOf('Quelle séance de musculation ?')).toBe('sport')
    expect(themeOf('Une prière pour ce soir')).toBe('spiritualite')
    expect(themeOf('Quelle tenue pour un mariage ?')).toBe('elegance')
    expect(themeOf('Bonjour')).toBe('general')
    for (const t of ['séance', 'repas', 'prière', 'tenue', 'planning', 'bonjour']) {
      for (const l of ['fr', 'en'] as const) {
        const r = fallbackReply(t, l) + blockedReply(l)
        expect(r).not.toMatch(/\bIA\b|\bAI\b|crédit|credit|prompt|généré|generated|erreur|error/i)
      }
    }
  })

  it('requêtes : message requis, historique borné, champ inconnu refusé', () => {
    expect(ConsultRequest.safeParse({ message: 'Salut' }).success).toBe(true)
    expect(ConsultRequest.safeParse({ message: '   ' }).success).toBe(false)
    expect(ConsultRequest.safeParse({ message: 'x', history: Array(13).fill({ role: 'user', text: 'a' }) }).success).toBe(false)
    expect(ConsultRequest.safeParse({ message: 'x', isPro: true }).success).toBe(false)
  })

  it('plafonds lus prudemment : vide = défaut, 0 = sans limite, faute de frappe = défaut', () => {
    expect([limitFrom(undefined, 5), limitFrom('', 5), limitFrom('0', 5), limitFrom('12', 5), limitFrom('-3', 5), limitFrom('1O', 5), limitFrom('2.5', 5)]).toEqual([5, 5, 0, 12, 5, 5, 5])
  })
})

describe('Scanner', () => {
  it('requêtes : image JPEG/PNG/WebP en base64 bornée, ou code-barres EAN', () => {
    const data = 'A'.repeat(200)
    expect(ScanRequest.safeParse({ kind: 'image', purpose: 'nutrition', image: { mimeType: 'image/jpeg', data } }).success).toBe(true)
    expect(ScanRequest.safeParse({ kind: 'image', purpose: 'nutrition', image: { mimeType: 'image/gif', data } }).success).toBe(false)
    expect(ScanRequest.safeParse({ kind: 'image', purpose: 'outfit', image: { mimeType: 'image/png', data: data + '<script>' } }).success).toBe(false)
    expect(ScanRequest.safeParse({ kind: 'barcode', code: '3017620422003' }).success).toBe(true)
    expect(ScanRequest.safeParse({ kind: 'barcode', code: '30176;DROP' }).success).toBe(false)
  })

  it('analyses : valeurs aberrantes refusées (le modèle ne peut pas renvoyer n’importe quoi)', () => {
    const item = { name: 'Riz', kcal: 200, protein_g: 4, carbs_g: 45, fat_g: 1 }
    expect(NutritionAnalysis.safeParse({ dish: 'Bol', items: [item], total_kcal: 200, advice: 'Bien.' }).success).toBe(true)
    expect(NutritionAnalysis.safeParse({ dish: 'Bol', items: [{ ...item, kcal: -5 }], total_kcal: 200, advice: '' }).success).toBe(false)
    expect(OutfitAnalysis.safeParse({ summary: 'Sobre', colors: ['marine'], pieces: [], season: 'automne', advice: ['Ajoute une ceinture.'] }).success).toBe(true)
    expect(OutfitAnalysis.safeParse({ summary: 'Sobre', colors: [], pieces: [], season: 'mousson', advice: ['x'] }).success).toBe(false)
  })

  it('Open Food Facts : fiche produit normalisée ; produit inconnu = null', () => {
    const p = productFromOff({ status: 1, product: { product_name: 'Pâte à tartiner', brands: 'Marque, Autre', nutriscore_grade: 'E', nutriments: { 'energy-kcal_100g': 539, proteins_100g: '6.3', sugars_100g: 56.3, salt_100g: 0.107 } } })
    expect(p).toEqual({ name: 'Pâte à tartiner', brand: 'Marque', nutriscore: 'e', per100g: { kcal: 539, protein: 6.3, carbs: null, sugars: 56.3, fat: null, salt: 0.1 } })
    expect(productFromOff({ status: 0 })).toBeNull()
  })
})
