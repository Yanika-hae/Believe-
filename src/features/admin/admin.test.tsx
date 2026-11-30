// Back-Office : validation du formulaire d'article ; écran fermé sans compte administrateur (la base applique de toute façon la règle).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DEF } from '../../lib'
import AdminPage, { ItemForm } from './AdminPage'
import type { Account } from '../auth/useAccount'

afterEach(() => cleanup())
const base = { space: 'elegance', title: 'Manteau droit', merchant_name: 'Maison X', affiliate_url: 'https://www.awin1.com/cread.php?x=1', season: 'hiver', price_tier: 'luxe', price_estimate: 389, composition: '100 % laine vierge' }

describe('Formulaire d’article', () => {
  it('article Élégance complet accepté', () => expect(ItemForm.safeParse(base).success).toBe(true))
  it('composition textile obligatoire pour une tenue, facultative pour les courses', () => {
    expect(ItemForm.safeParse({ ...base, composition: null }).success).toBe(false)
    expect(ItemForm.safeParse({ ...base, space: 'courses', composition: null }).success).toBe(true)
  })
  it('lien non sécurisé ou invalide refusé', () => {
    expect(ItemForm.safeParse({ ...base, affiliate_url: 'http://www.amazon.fr/x' }).success).toBe(false)
    expect(ItemForm.safeParse({ ...base, affiliate_url: 'javascript:alert(1)' }).success).toBe(false)
  })
})

describe('Accès', () => {
  it('sans compte : « Accès réservé », aucune donnée affichée', () => {
    const qc = new QueryClient()
    render(<QueryClientProvider client={qc}><AdminPage S={DEF()} upd={() => true} m={null} setM={() => undefined} sub="" account={{ available: true, session: null } as Account} /></QueryClientProvider>)
    expect(screen.getByText('Accès réservé.')).toBeTruthy(); expect(screen.queryByRole('table')).toBeNull()
  })
})
