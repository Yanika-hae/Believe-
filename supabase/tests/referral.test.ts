// @vitest-environment node
// Parrainage : 14 jours Pro pour les deux, une seule fois, jamais pour soi-même, réservé aux comptes récents, uniquement via le serveur.
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { ReferralClaim } from '../functions/_shared/referral.ts'
import { A, B, C, fails, freshDb, rows, service, signUp, user } from './pgkit'

const D = '00000000-0000-4000-8000-00000000000d'
let db: PGlite, codeA = ''
type R = { ok: boolean; code?: string; days?: number; referrer_rewarded?: boolean }
const claim = async (who: string, code: string) => (await rows<{ r: R }>(db, service, 'SELECT public.claim_referral($1, $2) AS r', [who, code]))[0].r
const trial = async (id: string) => (await rows<{ d: number | null }>(db, service, "SELECT round(extract(epoch FROM pro_trial_ends_at - NOW()) / 86400)::int AS d FROM public.profiles WHERE id = $1", [id]))[0].d

beforeAll(async () => {
  db = await freshDb()
  for (const [id, m] of [[A, 'a@t.dev'], [B, 'b@t.dev'], [C, 'c@t.dev'], [D, 'd@t.dev']]) await signUp(db, id, m)
  codeA = (await rows<{ referral_code: string }>(db, service, 'SELECT referral_code FROM public.profiles WHERE id = $1', [A]))[0].referral_code
  await rows(db, service, "UPDATE public.profiles SET created_at = NOW() - INTERVAL '30 days' WHERE id = $1", [D])
}, 60_000)

describe('Parrainage', () => {
  it('réservé au serveur : un client ne peut ni appeler la fonction ni écrire dans referrals', async () => {
    expect(await fails(db, user(B), 'SELECT public.claim_referral($1, $2)', [B, codeA])).toMatch(/permission denied/)
    expect(await fails(db, user(B), "INSERT INTO public.referrals (referrer_id, referred_id, code) VALUES ($1, $2, 'X')", [A, B])).toMatch(/permission denied/)
  })
  it('code invalide, inconnu ou auto-parrainage refusés', async () => {
    expect(await claim(B, 'abc')).toEqual({ ok: false, code: 'invalid_code' })
    expect(await claim(B, 'ZZZZZZZZ')).toEqual({ ok: false, code: 'invalid_code' })
    expect(await claim(A, codeA)).toEqual({ ok: false, code: 'self_referral' })
  })
  it('14 jours de Pro pour la filleule et la marraine (code insensible à la casse), accès Pro effectif', async () => {
    expect(await claim(B, ' ' + codeA.toLowerCase())).toEqual({ ok: true, days: 14, referrer_rewarded: true })
    expect([await trial(A), await trial(B)]).toEqual([14, 14])
    expect((await rows<{ p: boolean }>(db, user(B), 'SELECT public.has_pro_access() AS p'))[0].p).toBe(true)
    expect(await rows(db, user(B), 'SELECT status FROM public.referrals')).toEqual([{ status: 'rewarded' }])
    expect((await rows(db, service, "SELECT 1 FROM public.audit_logs WHERE action = 'referral_rewarded'"))).toHaveLength(1)
  })
  it('une seule fois par filleule ; les jours se cumulent pour la marraine', async () => {
    expect(await claim(B, codeA)).toEqual({ ok: false, code: 'already_referred' })
    expect(await claim(C, codeA)).toMatchObject({ ok: true })
    expect(await trial(A)).toBe(28)
  })
  it('compte trop ancien refusé (pas de parrainage a posteriori)', async () => {
    expect(await claim(D, codeA)).toEqual({ ok: false, code: 'not_new_account' })
  })
  it('contrat de la requête', () => {
    expect(ReferralClaim.safeParse({ code: 'AB12CD34' }).success).toBe(true)
    expect(ReferralClaim.safeParse({ code: 'ab12cd34' }).success).toBe(true)
    expect(ReferralClaim.safeParse({ code: "x'; drop" }).success).toBe(false)
  })
})
