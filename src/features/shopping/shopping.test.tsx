// Shopping et Courses : fiche article (composition textile, lien affilié transparent), saison, images limitées au stockage Believe, liste de courses.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { DEF } from '../../lib'
import { AFFILIATE_NOTICE, ShoppingItem, safeImage, seasonOf } from './catalog'
import { ShoppingCard } from './ShoppingPage'
import { addGroceries } from './RecipesPage'

afterEach(() => { cleanup(); vi.unstubAllEnvs() })

const item = ShoppingItem.parse({ id: '3f1d8a52-9c3e-4b7a-8e2d-4c9b1a7e3f60', space: 'elegance', title: 'Manteau droit', season: 'hiver', price_tier: 'luxe', price_estimate: '389.00', composition: '100 % laine vierge', image_url: 'https://abc.supabase.co/storage/v1/object/public/shopping-assets/m.webp', merchant_name: 'Maison X' })

describe('Fiche article', () => {
  it('marque, prix, gamme, composition textile ; lien vers la redirection comptée, marqué « sponsored », nouvel onglet', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://abc.supabase.co')
    render(<ShoppingCard it={item} />)
    expect(screen.getByText(/Maison X · 389,00 €/)).toBeTruthy(); expect(screen.getByText(/Luxe/)).toBeTruthy()
    expect(screen.getByText('100 % laine vierge')).toBeTruthy()
    const a = screen.getByRole('link', { name: /Acheter chez Maison X/ })
    expect(a.getAttribute('href')).toBe('https://abc.supabase.co/functions/v1/affiliate-redirect?item=' + item.id)
    expect(a.getAttribute('rel')).toBe('noopener noreferrer sponsored'); expect(a.getAttribute('target')).toBe('_blank')
  })
  it('images : seulement depuis le stockage Believe (aucun traceur d’un site marchand)', () => {
    expect(safeImage('https://abc.supabase.co/x.webp')).not.toBeNull()
    expect(safeImage('https://cdn.marchand.com/x.webp')).toBeNull(); expect(safeImage('http://abc.supabase.co/x.webp')).toBeNull()
  })
  it('mention d’affiliation exacte du cahier des charges', () => {
    expect(AFFILIATE_NOTICE).toBe('En achetant via nos liens, Believe peut percevoir une commission d’affiliation sans aucun surcoût pour vous.')
  })
})

describe('Saison et liste de courses', () => {
  it('saison du moment', () => {
    expect([seasonOf(new Date(2026, 0, 10)), seasonOf(new Date(2026, 3, 10)), seasonOf(new Date(2026, 6, 10)), seasonOf(new Date(2026, 9, 10)), seasonOf(new Date(2026, 11, 25))]).toEqual(['hiver', 'printemps', 'ete', 'automne', 'hiver'])
  })
  it('ingrédients ajoutés sans doublon (casse ignorée), vides ignorés', () => {
    const s = DEF()
    expect(addGroceries(s, ['200 g de riz', 'Oignon', '  ', 'oignon'])).toBe(2)
    expect(addGroceries(s, ['Oignon'])).toBe(0)
    expect(s.groceries?.map(g => g.t)).toEqual(['200 g de riz', 'Oignon'])
  })
})
