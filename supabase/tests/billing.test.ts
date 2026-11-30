// @vitest-environment node
// Abonnements unifiés et quotas : calcul du niveau d'accès, protections, atomicité des quotas (PostgreSQL 16 via PGlite).
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { A, B, C, fails, freshDb, rows, service, signUp, user } from './pgkit'

let db: PGlite
const tier = async (uid: string) => (await rows<{ subscription_tier: string; subscription_source: string | null }>(db, service, 'SELECT subscription_tier, subscription_source FROM public.profiles WHERE id = $1', [uid]))[0]
const sub = (uid: string, provider: string, ext: string, status: string, end: string) =>
  rows(db, service, `INSERT INTO public.subscriptions (user_id, provider, external_id, status, current_period_end) VALUES ($1, $2, $3, $4, ${end})
                     ON CONFLICT (provider, external_id) DO UPDATE SET status = EXCLUDED.status, current_period_end = EXCLUDED.current_period_end`, [uid, provider, ext, status])
const refresh = (uid: string) => rows(db, service, 'SELECT public.refresh_subscription_tier($1) AS t', [uid])
const quota = async (uid: string, feature: string, daily: number, burst = 0) =>
  (await rows<{ q: { allowed: boolean; reason: string | null; remaining: number | null; log_id?: string } }>(db, service, 'SELECT public.consume_quota($1, $2, $3, $4) AS q', [uid, feature, daily, burst]))[0].q

beforeAll(async () => {
  db = await freshDb()
  await signUp(db, A, 'a@test.dev'); await signUp(db, B, 'b@test.dev'); await signUp(db, C, 'c@test.dev')
}, 60_000)

describe('Abonnements unifiés Stripe + RevenueCat', () => {
  it('un abonnement actif donne Pro, son expiration ramène à Gratuit', async () => {
    await sub(A, 'stripe', 'sub_1', 'active', "NOW() + INTERVAL '30 days'"); await refresh(A)
    expect(await tier(A)).toEqual({ subscription_tier: 'pro', subscription_source: 'stripe' })
    await sub(A, 'stripe', 'sub_1', 'canceled', "NOW() - INTERVAL '1 day'"); await refresh(A)
    expect(await tier(A)).toEqual({ subscription_tier: 'free', subscription_source: null })
  })

  it('iOS actif + Web résilié : l’accès Pro est conservé (un achat débloque toutes les plateformes)', async () => {
    await sub(B, 'revenuecat', 'rc_ios_1', 'active', "NOW() + INTERVAL '300 days'")
    await sub(B, 'stripe', 'sub_2', 'canceled', "NOW() - INTERVAL '1 day'"); await refresh(B)
    expect(await tier(B)).toEqual({ subscription_tier: 'pro', subscription_source: 'revenuecat' })
    expect((await rows<{ ok: boolean }>(db, user(B), 'SELECT public.has_pro_access() AS ok'))[0].ok).toBe(true)
  })

  it('paiement en relance (past_due) : accès maintenu ; abonnement actif mais période dépassée : coupé', async () => {
    await sub(C, 'stripe', 'sub_3', 'past_due', "NOW() + INTERVAL '3 days'"); await refresh(C)
    expect((await tier(C)).subscription_tier).toBe('pro')
    await sub(C, 'stripe', 'sub_3', 'active', "NOW() - INTERVAL '1 hour'"); await refresh(C)
    expect((await tier(C)).subscription_tier).toBe('free')
  })

  it('« founder » n’est jamais rétrogradé automatiquement', async () => {
    await rows(db, service, "UPDATE public.profiles SET subscription_tier = 'founder' WHERE id = $1", [C]); await refresh(C)
    expect((await tier(C)).subscription_tier).toBe('founder')
    await rows(db, service, "UPDATE public.profiles SET subscription_tier = 'free' WHERE id = $1", [C])
  })

  it('le client ne peut ni recalculer son niveau, ni écrire un abonnement, ni lire celui d’un autre', async () => {
    expect(await fails(db, user(A), 'SELECT public.refresh_subscription_tier($1)', [A])).toMatch(/permission denied/)
    expect(await fails(db, user(A), "INSERT INTO public.subscriptions (user_id, provider, external_id, status) VALUES ($1, 'stripe', 'x', 'active')", [A])).toMatch(/permission denied/)
    expect(await rows(db, user(A), 'SELECT * FROM public.subscriptions WHERE user_id = $1', [B])).toEqual([])
    expect(await rows(db, user(B), 'SELECT external_id FROM public.subscriptions ORDER BY external_id')).toEqual([{ external_id: 'rc_ios_1' }, { external_id: 'sub_2' }])
  })
})

describe('Quotas (IA, scanner)', () => {
  it('limite quotidienne respectée puis refus « daily », sans journaliser les refus', async () => {
    const r = [await quota(A, 'scanner', 3), await quota(A, 'scanner', 3), await quota(A, 'scanner', 3), await quota(A, 'scanner', 3)]
    expect(r.map(x => x.allowed)).toEqual([true, true, true, false])
    expect(r[3].reason).toBe('daily'); expect(r[2].remaining).toBe(0)
    expect(r[0].log_id).toMatch(/^[0-9a-f-]{36}$/)
    const n = await rows<{ n: number }>(db, service, "SELECT count(*)::int AS n FROM public.ai_usage_logs WHERE user_id = $1 AND feature = 'scanner'", [A])
    expect(n[0].n).toBe(3)
  })

  it('compteurs indépendants par utilisateur et par fonctionnalité ; 0 = sans limite quotidienne', async () => {
    expect((await quota(B, 'scanner', 3)).allowed).toBe(true)
    expect((await quota(A, 'ai_consult', 5)).allowed).toBe(true)
    for (let i = 0; i < 12; i++) expect((await quota(C, 'ai_consult', 0)).allowed).toBe(true)
  })

  it('anti-rafale : au-delà de N appels par minute, refus « burst »', async () => {
    const r = [] as boolean[]
    for (let i = 0; i < 4; i++) r.push((await quota(B, 'ai_consult', 0, 3)).allowed)
    expect(r).toEqual([true, true, true, false])
    expect((await quota(B, 'ai_consult', 0, 3)).reason).toBe('burst')
  })

  it('fonctionnalité invalide refusée ; appel interdit au client', async () => {
    expect(await fails(db, service, "SELECT public.consume_quota($1, 'DROP TABLE', 1, 1)", [A])).toMatch(/invalide/)
    expect(await fails(db, user(A), "SELECT public.consume_quota($1, 'scanner', 1000, 0)", [A])).toMatch(/permission denied/)
  })
})
