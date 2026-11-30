// Maquillage et soins reliés au shop, « Ma liste », citations dans les fiches.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { DEF } from '../../lib'
import type { State } from '../../lib'
import { BOOKS, ELEGANCE } from '../academy/content'
import { BookFiche } from '../library/EditorialBooks'
import { BookForm, quotesOf } from '../admin/ContentTab'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ShoppingPage, { ShoppingCard } from './ShoppingPage'

afterEach(() => { cleanup(); localStorage.clear() })
const live = () => { let s = DEF(); const upd = vi.fn((f: (x: State) => void, _ok?: string) => { const n: State = JSON.parse(JSON.stringify(s)); f(n); s = n; return true }); return { get: () => s, upd } }
const item = { id: '11111111-1111-4111-8111-111111111111', space: 'beaute' as const, title: 'Crème solaire visage SPF 50', season: null, price_tier: 'moyen' as const, price_estimate: 18, composition: null, image_url: 'x', merchant_name: 'Pharmacie Exemple', tags: ['spf'] }

describe('Élégance & Soins : maquillage et corps', () => {
  it('leçons de maquillage et de soin du corps présentes, reliées à des étiquettes du shop, alternées dès les premiers jours', () => {
    const mq = ELEGANCE.filter(l => l.category === 'maquillage')
    expect(mq.length).toBeGreaterThanOrEqual(6)
    expect(mq.every(l => l.shop_tags.length > 0)).toBe(true)
    expect(ELEGANCE.slice(0, 5).map(l => l.category)).toContain('maquillage')
  })
})

describe('Ma liste', () => {
  it('ajouter puis retrouver le produit dans Ma liste, avec le retrait', () => {
    const st = live()
    const { rerender } = render(<ShoppingCard it={item} S={st.get()} upd={st.upd} />)
    fireEvent.click(screen.getByRole('button', { name: /Ajouter à ma liste/ }))
    expect(st.get().wish).toEqual([{ id: item.id, t: item.title, m: 'Pharmacie Exemple' }])
    rerender(<ShoppingCard it={item} S={st.get()} upd={st.upd} />)
    expect(screen.getByRole('button', { name: /Dans ma liste/ }).getAttribute('aria-pressed')).toBe('true')
    cleanup()
    render(<QueryClientProvider client={new QueryClient()}><ShoppingPage S={st.get()} upd={st.upd} m={null} setM={() => undefined} sub="" /></QueryClientProvider>)
    fireEvent.click(within(screen.getByRole('group', { name: 'Rayon' })).getByRole('button', { name: /Ma liste \(1\)/ }))
    expect(screen.getByText('Crème solaire visage SPF 50')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retirer Crème solaire visage SPF 50 de ma liste' }))
    expect(st.get().wish).toEqual([])
  })
})

describe('Citations dans les fiches', () => {
  it('chaque fiche a ses citations sourcées, affichées dans la fiche', () => {
    expect(BOOKS.length).toBeGreaterThanOrEqual(20); expect(new Set(BOOKS.map(b => b.domain)).size).toBeGreaterThanOrEqual(15)
    expect(BOOKS.every(b => b.quotes.length > 0 && b.quotes.every(q => q.source.length > 0))).toBe(true)
    render(<BookFiche b={BOOKS.find(b => b.title === 'Le livre des Proverbes')!} />)
    expect(screen.getByRole('heading', { name: 'Citations à retenir' })).toBeTruthy()
    expect(screen.getByText(/Elle est revêtue de force et de gloire/)).toBeTruthy()
    expect(screen.getByText(/Proverbes 31, 25/)).toBeTruthy()
  })
  it('Back-Office : « texte — source », la source est exigée', () => {
    expect(quotesOf('« Aimer, c’est tout donner. » — Thérèse de Lisieux')).toEqual([{ text: 'Aimer, c’est tout donner.', source: 'Thérèse de Lisieux' }])
    const base = { title: 'Titre', author: 'Auteur', domain: 'Droit et justice', summary: 'Un résumé suffisamment long pour être utile.', key_points_json: ['a'], takeaways_json: ['b'], debate_topics_json: [], current_events_link: null, is_premium: true }
    expect(BookForm.safeParse({ ...base, quotes_json: quotesOf('Sans source') }).success).toBe(false)
    expect(BookForm.safeParse({ ...base, quotes_json: quotesOf('Texte — Source') }).success).toBe(true)
  })
})
