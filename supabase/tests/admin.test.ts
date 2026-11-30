// @vitest-environment node
// Back-Office : métriques réservées aux administrateurs, lecture des profils par un admin, statut accordé à la main (même calcul que les achats).
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { AdminAction, banDuration } from '../functions/_shared/admin.ts'
import { A, B, C, fails, freshDb, rows, service, signUp, user } from './pgkit'

let db: PGlite
beforeAll(async () => {
  db = await freshDb()
  await signUp(db, A, 'admin@test.dev'); await signUp(db, B, 'b@test.dev'); await signUp(db, C, 'c@test.dev')
  await rows(db, service, "UPDATE public.profiles SET role = 'admin' WHERE id = $1", [A])
  await rows(db, service, "INSERT INTO public.ai_usage_logs (user_id, feature, tokens_used) VALUES ($1, 'ai_consult', 120), ($1, 'scanner', 0)", [B])
}, 60_000)

describe('Métriques du Back-Office', () => {
  it('réservées aux administrateurs', async () => {
    expect(await fails(db, user(B), 'SELECT public.admin_metrics()')).toMatch(/Réservé aux administrateurs/)
    const [r] = await rows<{ m: Record<string, number> }>(db, user(A), 'SELECT public.admin_metrics() AS m')
    expect(r.m).toMatchObject({ users_total: 3, pro_total: 0, dau: 1, ai_today: 1, scans_today: 1, ai_30d: 2, tokens_30d: 120 })
  })
  it('un admin lit tous les profils ; un utilisateur, seulement le sien', async () => {
    expect(await rows(db, user(A), 'SELECT id FROM public.profiles')).toHaveLength(3)
    expect(await rows(db, user(B), 'SELECT id FROM public.profiles')).toEqual([{ id: B }])
  })
  it('même un admin ne modifie pas le statut depuis le client (passage obligé par la fonction serveur journalisée)', async () => {
    expect(await fails(db, user(A), "UPDATE public.profiles SET subscription_tier = 'pro' WHERE id = $1", [B])).toMatch(/permission denied|Interdit/)
  })
})

describe('Statut accordé par un administrateur', () => {
  it('Pro offert : abonnement « admin » pris en compte par le calcul commun, conservé lors d’un webhook', async () => {
    await rows(db, service, "INSERT INTO public.subscriptions (user_id, provider, external_id, status) VALUES ($1, 'admin', $2, 'active')", [C, 'admin:' + C])
    await rows(db, service, 'SELECT public.refresh_subscription_tier($1)', [C])
    expect((await rows<{ subscription_tier: string; subscription_source: string }>(db, service, 'SELECT subscription_tier, subscription_source FROM public.profiles WHERE id = $1', [C]))[0]).toEqual({ subscription_tier: 'pro', subscription_source: 'admin' })
    await rows(db, service, "INSERT INTO public.subscriptions (user_id, provider, external_id, status, current_period_end) VALUES ($1, 'stripe', 'sub_old', 'canceled', NOW() - INTERVAL '1 day')", [C])
    await rows(db, service, 'SELECT public.refresh_subscription_tier($1)', [C])
    expect((await rows<{ subscription_tier: string }>(db, service, 'SELECT subscription_tier FROM public.profiles WHERE id = $1', [C]))[0].subscription_tier).toBe('pro')
  })
  it('contrat des actions', () => {
    expect(AdminAction.safeParse({ action: 'set_tier', user_id: B, tier: 'pro', days: 30 }).success).toBe(true)
    expect(AdminAction.safeParse({ action: 'set_tier', user_id: B, tier: 'admin' }).success).toBe(false)
    expect(AdminAction.safeParse({ action: 'suspend', user_id: 'x', suspended: true }).success).toBe(false)
    expect(AdminAction.safeParse({ action: 'delete_all', user_id: B }).success).toBe(false)
    expect([banDuration(true), banDuration(false)]).toEqual(['876000h', 'none'])
  })
})
