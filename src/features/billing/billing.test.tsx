// Paiements côté client : redirections Stripe contrôlées, RevenueCat (SDK simulé), paywall doux, export CSV, limite gratuite des habitudes.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEF } from '../../lib'
import type { State } from '../../lib'
import Habits from '../../Habits'
import { needsProForHabit, PAYWALL_COPY, PRO_BENEFITS } from './plans'
import { nativeProvider, safeStripeUrl, webProvider, type RcSdk } from './purchases'
import { proFrom, type Entitlement } from './useEntitlement'
import { Paywall } from './Paywall'
import { exportToCsv } from '../auth/DataRightsCard'
import type { Account } from '../auth/useAccount'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

const sbWith = (invoke: (name: string, o: unknown) => Promise<{ data: unknown; error: unknown }>) => ({ functions: { invoke: vi.fn(invoke) } }) as unknown as SupabaseClient
const ent = (over: Partial<Entitlement> = {}): Entitlement => ({ status: 'ready', isPro: false, tier: 'free', trialEndsAt: null, refresh: vi.fn(async () => false), ...over })
const account = (signedIn: boolean): Account => ({
  available: true, migration: null, signIn: vi.fn(async () => null), signOut: vi.fn(async () => undefined),
  session: signedIn ? ({ user: { id: '00000000-0000-4000-8000-0000000000aa', email: 'a@test.dev' } } as unknown as Account['session']) : null,
})

describe('Règles d’accès', () => {
  it('3 habitudes personnalisées en gratuit, illimité en Pro', () => {
    expect([needsProForHabit(2, false), needsProForHabit(3, false), needsProForHabit(10, true)]).toEqual([false, true, false])
  })
  it('Pro = abonnement, fondateur ou essai de parrainage en cours', () => {
    const now = Date.parse('2026-11-30T00:00:00Z')
    expect(proFrom('pro', null, now)).toBe(true); expect(proFrom('founder', null, now)).toBe(true)
    expect(proFrom('free', '2026-12-10T00:00:00Z', now)).toBe(true); expect(proFrom('free', '2026-11-01T00:00:00Z', now)).toBe(false)
  })
})

describe('Web : Stripe Checkout et Portail', () => {
  it('ouvre uniquement une page checkout.stripe.com renvoyée par le serveur', async () => {
    const go = vi.fn()
    const p = webProvider(sbWith(async () => ({ data: { ok: true, url: 'https://checkout.stripe.com/c/pay/cs_test_1' }, error: null })), go)
    expect(await p.buy('yearly')).toEqual({ kind: 'redirected' })
    expect(go).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1')
  })
  it('adresse inattendue refusée, déjà abonné expliqué, aucune redirection', async () => {
    const go = vi.fn()
    expect(await webProvider(sbWith(async () => ({ data: { ok: true, url: 'https://evil.example/pay' }, error: null })), go).buy('monthly')).toMatchObject({ kind: 'error' })
    expect(await webProvider(sbWith(async () => ({ data: null, error: { context: { status: 409 } } })), go).buy('monthly')).toEqual({ kind: 'error', message: 'Vous êtes déjà abonné à Believe Pro.' })
    expect(go).not.toHaveBeenCalled()
    expect(safeStripeUrl('https://billing.stripe.com/p/session/x', 'portal')).toBe('https://billing.stripe.com/p/session/x')
    expect(safeStripeUrl('https://billing.stripe.com.evil.io/x', 'portal')).toBeNull()
  })
})

describe('Mobile : RevenueCat (SDK simulé)', () => {
  const sdk = (over: Partial<RcSdk> = {}): RcSdk & Record<string, ReturnType<typeof vi.fn>> => {
    const info = { entitlements: { active: { pro: {} } }, managementURL: 'https://apps.apple.com/account/subscriptions' }
    return {
      configure: vi.fn(async () => undefined), logIn: vi.fn(async () => ({})),
      getOfferings: vi.fn(async () => ({ current: { availablePackages: [{ packageType: 'MONTHLY', identifier: '$rc_monthly' }, { packageType: 'ANNUAL', identifier: '$rc_annual' }] } })),
      purchasePackage: vi.fn(async () => ({ customerInfo: info })), restorePurchases: vi.fn(async () => ({ customerInfo: info })), getCustomerInfo: vi.fn(async () => ({ customerInfo: info })),
      ...over,
    } as RcSdk & Record<string, ReturnType<typeof vi.fn>>
  }
  it('identifiant RevenueCat = identifiant du compte ; achat du forfait annuel', async () => {
    const s = sdk(), p = nativeProvider(s, 'appl_key_123456', 'uid-1', 'ios')
    expect(await p.buy('yearly')).toEqual({ kind: 'purchased' })
    expect(s.configure).toHaveBeenCalledWith({ apiKey: 'appl_key_123456', appUserID: 'uid-1' })
    expect(s.purchasePackage).toHaveBeenCalledWith({ aPackage: { packageType: 'ANNUAL', identifier: '$rc_annual' } })
  })
  it('annulation par l’utilisateur ≠ erreur ; restauration ; gestion par la boutique', async () => {
    const p = nativeProvider(sdk({ purchasePackage: vi.fn(async () => { throw Object.assign(new Error('x'), { userCancelled: true }) }) }), 'k_1234567890', 'u', 'android')
    expect(await p.buy('monthly')).toEqual({ kind: 'cancelled' })
    expect(await p.restore()).toEqual({ kind: 'restored', active: true })
    expect(await p.manageUrl()).toBe('https://apps.apple.com/account/subscriptions')
  })
})

describe('Paywall doux', () => {
  it('connecté : bénéfices, deux offres TTC, « Restaurer mes achats », « Plus tard » ferme ; aucun vocabulaire technique', () => {
    const close = vi.fn()
    render(<Paywall context="habits" account={account(true)} ent={ent()} onClose={close} />)
    expect(screen.getByRole('dialog', { name: PAYWALL_COPY.habits.title })).toBeTruthy()
    for (const b of PRO_BENEFITS) expect(screen.getByText(b)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Annuel · 59,99 €/ })).toBeTruthy(); expect(screen.getByRole('button', { name: /Mensuel · 7,99 €/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Restaurer mes achats' })).toBeTruthy()
    expect(screen.getByText(/Prix TTC/)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/crédit|prompt|généré par/i)
    fireEvent.click(screen.getByRole('button', { name: 'Plus tard' })); expect(close).toHaveBeenCalled()
  })
  it('non connecté : invitation à se connecter (Google / Apple) au lieu des offres', () => {
    render(<Paywall context="companion" account={account(false)} ent={ent({ status: 'signed_out' })} onClose={() => undefined} />)
    expect(screen.getByRole('button', { name: 'Continuer avec Google' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /59,99/ })).toBeNull()
  })
})

describe('Export CSV', () => {
  it('une section par table, échappement et neutralisation des formules de tableur', () => {
    const csv = exportToCsv({ tables: { habits: [{ id: '1', title: '=HYPERLINK("x")' }, { id: '2', title: 'Lire, prier' }], vide: [] } })
    expect(csv.split('\n')).toEqual(['## habits', 'id,title', '1,"\'=HYPERLINK(""x"")"', '2,"Lire, prier"', ''])
  })
})

describe('Limite gratuite des habitudes (paywall contextuel)', () => {
  const withCustom = (n: number): State => { const s = DEF(); for (let i = 0; i < n; i++) s.habits.push({ id: 'hc' + i, n: 'Perso ' + i, c: 'Esprit' }); return s }
  const mountHabits = (s: State, e: Entitlement) => {
    const upd = vi.fn(() => true), paywall = vi.fn()
    render(<Habits S={s} upd={upd} m={null} setM={() => undefined} sub="" account={account(true)} ent={e} paywall={paywall} />)
    fireEvent.change(screen.getByLabelText('Nom de l’habitude'), { target: { value: 'Nouvelle' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    return { upd, paywall }
  }
  it('4e habitude personnalisée en gratuit : paywall, rien n’est ajouté ni retiré', () => {
    const { upd, paywall } = mountHabits(withCustom(3), ent())
    expect(paywall).toHaveBeenCalledWith('habits'); expect(upd).not.toHaveBeenCalled()
  })
  it('Pro, ou moins de 3 habitudes, ou état inconnu (hors ligne) : ajout direct', () => {
    expect(mountHabits(withCustom(3), ent({ isPro: true })).paywall).not.toHaveBeenCalled(); cleanup()
    expect(mountHabits(withCustom(2), ent()).upd).toHaveBeenCalled(); cleanup()
    expect(mountHabits(withCustom(5), ent({ status: 'offline' })).upd).toHaveBeenCalled()
  })
})
