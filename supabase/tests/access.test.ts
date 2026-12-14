// @vitest-environment node
// Accès réservé aux adultes ayant accepté les documents ; invitations par lien (amie, défi) ; modification d'un message.
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { A, B, C, fails, freshDb, rows, service, signUp, user } from './pgkit'

const D = '00000000-0000-4000-8000-00000000000d'
const DOCS = ['cgu_cgv', 'confidentialite', 'ia', 'rgpd']
let db: PGlite
const code = async (id: string) => (await rows<{ c: string }>(db, service, 'SELECT referral_code AS c FROM public.profiles WHERE id = $1', [id]))[0].c
const one = async <T>(who: string, sql: string, p: unknown[] = []) => (await rows<{ r: T }>(db, user(who), sql, p))[0].r

beforeAll(async () => {
  db = await freshDb()
  await signUp(db, A, 'a@t.dev', { full_name: 'Ava Martin' }); await signUp(db, B, 'b@t.dev', { full_name: 'Bella Durand' })
  await signUp(db, C, 'c@t.dev', { full_name: 'Chloé' }, { accept: false }); await signUp(db, D, 'd@t.dev', { full_name: 'Dina' }, { accept: false })
}, 60_000)

describe('Acceptation des conditions', () => {
  it('moins de 18 ans refusé, quatre documents exigés, version obligatoire', async () => {
    expect(await fails(db, user(C), 'SELECT public.accept_terms($1, $2, $3)', ['v1', 17, DOCS])).toMatch(/18 ans ou plus/)
    expect(await fails(db, user(C), 'SELECT public.accept_terms($1, $2, $3)', ['v1', 30, ['cgu_cgv', 'confidentialite', 'ia']])).toMatch(/quatre documents/)
    expect(await fails(db, user(C), 'SELECT public.accept_terms($1, $2, $3)', ['', 30, DOCS])).toMatch(/Version invalide/)
    expect((await rows(db, user(C), 'SELECT * FROM public.terms_acceptances'))).toHaveLength(0)
    expect(await fails(db, { role: 'anon' }, 'SELECT public.accept_terms($1, $2, $3)', ['v1', 30, DOCS])).toMatch(/permission denied/)
  })
  it('sans acceptation : aucune fonction ni écriture sociale', async () => {
    for (const [sql, p] of [['SELECT public.request_friend($1)', ['ABCDEF12']], ['SELECT public.friend_invite_preview($1)', ['ABCDEF12']], ['SELECT public.accept_friend_invite($1)', ['ABCDEF12']],
      ['SELECT public.join_challenge($1)', ['ABCDEF']], ['SELECT * FROM public.challenge_preview($1)', ['ABCDEF']], ['SELECT public.start_conversation($1)', [A]]] as const)
      expect(await fails(db, user(C), sql, [...p])).toMatch(/majeures ayant accepté/)
    expect(await fails(db, user(C), "INSERT INTO public.stories (media_url) VALUES ($1)", [C + '/s.jpg'])).toMatch(/row-level security/)
    expect(await fails(db, user(C), "INSERT INTO public.challenges (type, title) VALUES ('streak_7d', 'x')")).toMatch(/row-level security/)
  })
  it('le client ne peut pas se déclarer majeur lui-même (colonnes réservées au serveur)', async () => {
    expect(await fails(db, user(C), "UPDATE public.profiles SET adult_confirmed_at = NOW(), terms_version = 'x' WHERE id = $1", [C])).toMatch(/permission denied/)
    expect(await fails(db, user(C), "INSERT INTO public.terms_acceptances (user_id, version, documents, adult) VALUES ($1, 'x', ARRAY['a'], true)", [C])).toMatch(/permission denied/)
  })
  it('acceptation valide : preuve conservée (sans âge), état lisible par le compte, accès ouvert', async () => {
    expect((await one<{ ok: boolean }>(C, 'SELECT public.accept_terms($1, $2, $3) AS r', ['2026-12-07', 25, DOCS])).ok).toBe(true)
    const t = await one<{ version: string; adult: boolean }>(C, 'SELECT public.my_terms() AS r')
    expect(t).toMatchObject({ version: '2026-12-07', adult: true })
    const [p] = await rows<Record<string, unknown>>(db, user(C), 'SELECT * FROM public.terms_acceptances')
    expect(Object.keys(p).sort()).toEqual(['accepted_at', 'adult', 'documents', 'id', 'user_id', 'version']) // aucun âge ni date de naissance
    expect(await one(C, 'SELECT public.has_accepted_terms() AS r')).toBe(true)
  })
})

describe('Invitation d’amie par lien', () => {
  it('aperçu du prénom, acceptation en un geste (amitié immédiate), idempotent', async () => {
    expect(await one(B, 'SELECT public.friend_invite_preview($1) AS r', [await code(A)])).toBe('Ava')
    expect(await one(B, 'SELECT public.friend_invite_preview($1) AS r', ['ZZZZZZZZ'])).toBeNull()
    expect(await one(B, 'SELECT public.accept_friend_invite($1) AS r', [await code(A)])).toBe('accepted')
    expect(await rows(db, user(A), 'SELECT name, status FROM public.my_friends()')).toEqual([{ name: 'Bella', status: 'accepted' }])
    expect(await one(B, 'SELECT public.accept_friend_invite($1) AS r', [await code(A)])).toBe('already_friends')
    expect(await one(A, 'SELECT public.accept_friend_invite($1) AS r', [await code(A)])).toBe('not_found') // pas soi-même
  })
  it('un lien ne passe pas un blocage ; l’indicateur du trigger ne reste pas actif', async () => {
    await rows(db, user(C), 'SELECT public.accept_friend_invite($1)', [await code(A)])
    await rows(db, user(A), 'SELECT public.block_user($1)', [C])
    expect(await one(C, 'SELECT public.accept_friend_invite($1) AS r', [await code(A)])).toBe('not_found')
    expect(await one(C, 'SELECT public.friend_invite_preview($1) AS r', [await code(A)])).toBeNull()
    // un client ne peut toujours pas créer une amitié déjà acceptée par SQL direct
    expect(await fails(db, user(B), "INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'accepted')", [B, C])).toMatch(/commence en attente/)
  })
})

describe('Défi par lien', () => {
  it('aperçu (titre, créatrice, participantes) puis rejoindre ; déjà rejointe signalée', async () => {
    const [ch] = await rows<{ join_code: string }>(db, user(A), "INSERT INTO public.challenges (type, title) VALUES ('streak_7d', '7 jours de prière') RETURNING join_code")
    const [pv] = await rows<{ title: string; owner_name: string; joined: boolean }>(db, user(B), 'SELECT title, owner_name, joined FROM public.challenge_preview($1)', [ch.join_code.toLowerCase()])
    expect(pv).toEqual({ title: '7 jours de prière', owner_name: 'Ava', joined: false })
    expect(await one(B, 'SELECT public.join_challenge($1) AS r', [ch.join_code])).not.toBeNull()
    expect((await rows<{ joined: boolean }>(db, user(B), 'SELECT joined FROM public.challenge_preview($1)', [ch.join_code]))[0].joined).toBe(true)
    expect(await rows(db, user(B), 'SELECT * FROM public.challenge_preview($1)', ['NOPE00'])).toEqual([])
  })
})

describe('Modifier un message', () => {
  it('par son auteure seulement, dans les 15 minutes, jamais supprimé ni retiré ; mention « modifié »', async () => {
    await rows(db, user(A), 'SELECT public.accept_friend_invite($1)', [await code(B)]) // déjà amies : sans effet
    const cid = await one<string>(A, 'SELECT public.start_conversation($1) AS r', [B])
    const [m] = await rows<{ id: string }>(db, user(A), "INSERT INTO public.messages (conversation_id, content) VALUES ($1, 'Bonjour') RETURNING id", [cid])
    await rows(db, user(A), "SELECT public.edit_message($1, '  Bonjour à toi  ')", [m.id])
    expect((await rows<{ content: string; edited: boolean }>(db, user(B), 'SELECT content, edited_at IS NOT NULL AS edited FROM public.messages WHERE id = $1', [m.id]))[0]).toEqual({ content: 'Bonjour à toi', edited: true })
    expect(await fails(db, user(B), "SELECT public.edit_message($1, 'piraté')", [m.id])).toMatch(/Interdit/)
    expect(await fails(db, user(A), "UPDATE public.messages SET content = 'direct' WHERE id = $1", [m.id])).toMatch(/ne peut être que supprimé/)
    expect(await fails(db, user(A), "SELECT public.edit_message($1, '   ')", [m.id])).toMatch(/invalide/)
    await rows(db, service, "UPDATE public.messages SET created_at = NOW() - INTERVAL '16 minutes' WHERE id = $1", [m.id])
    expect(await fails(db, user(A), "SELECT public.edit_message($1, 'trop tard')", [m.id])).toMatch(/15 minutes/)
    const [m2] = await rows<{ id: string }>(db, user(A), "INSERT INTO public.messages (conversation_id, content) VALUES ($1, 'à effacer') RETURNING id", [cid])
    await rows(db, user(A), 'UPDATE public.messages SET deleted_at = NOW() WHERE id = $1', [m2.id])
    expect(await fails(db, user(A), "SELECT public.edit_message($1, 'ressuscité')", [m2.id])).toMatch(/ne peut plus/)
  })
})
