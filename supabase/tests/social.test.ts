// @vitest-environment node
// Lot 5 : amis par code, blocage (non contournable), conversations et groupes entre amies, stories et purge physique,
// défis par code, notices de modération, comptes inactifs, statistiques réservées aux administrateurs.
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { A, B, C, fails, freshDb, rows, service, signUp, user } from './pgkit'

const D = '00000000-0000-4000-8000-00000000000d'
let db: PGlite
const code = async (id: string) => (await rows<{ c: string }>(db, service, 'SELECT referral_code AS c FROM public.profiles WHERE id = $1', [id]))[0].c
const one = async <T>(who: string, sql: string, p: unknown[] = []) => (await rows<{ r: T }>(db, user(who), sql, p))[0].r

beforeAll(async () => {
  db = await freshDb()
  for (const [id, m, n] of [[A, 'a@t.dev', 'Ava Martin'], [B, 'b@t.dev', 'Bella Durand'], [C, 'c@t.dev', 'Chloé'], [D, 'd@t.dev', '']]) await signUp(db, id, m, n ? { full_name: n } : {})
}, 60_000)

describe('Amis par code', () => {
  it('demande puis acceptation réciproque ; prénom seul, jamais l’e-mail', async () => {
    expect(await one(A, 'SELECT public.request_friend($1) AS r', [await code(B)])).toBe('requested')
    expect(await one(A, 'SELECT public.request_friend($1) AS r', [await code(B)])).toBe('already_requested')
    expect(await one(B, 'SELECT public.request_friend($1) AS r', [await code(A)])).toBe('accepted')
    const f = await rows<{ name: string; status: string }>(db, user(A), 'SELECT name, status FROM public.my_friends()')
    expect(f).toEqual([{ name: 'Bella', status: 'accepted' }])
    expect(await one(A, 'SELECT public.request_friend($1) AS r', ['ZZZZZZZZ'])).toBe('not_found')
    expect(await one(A, 'SELECT public.request_friend($1) AS r', [await code(A)])).toBe('not_found')
  })
  it('le blocage ne se contourne pas : la personne bloquée ne voit plus la relation, ne peut ni la supprimer ni redemander', async () => {
    await one(C, 'SELECT public.request_friend($1) AS r', [await code(A)])
    await rows(db, user(A), 'SELECT public.block_user($1)', [C])
    expect(await rows(db, user(C), 'SELECT * FROM public.my_friends()')).toEqual([])
    await rows(db, user(C), 'DELETE FROM public.friendships WHERE requester_id = $1 OR addressee_id = $1', [A])
    expect((await rows(db, service, "SELECT 1 FROM public.friendships WHERE status = 'blocked' AND blocked_by = $1", [A]))).toHaveLength(1)
    expect(await one(C, 'SELECT public.request_friend($1) AS r', [await code(A)])).toBe('not_found')
  })
})

describe('Conversations', () => {
  it('réservées aux amies ; une seule conversation privée par paire ; noms des membres', async () => {
    expect(await fails(db, user(A), 'SELECT public.start_conversation($1)', [D])).toMatch(/réservée aux amis/)
    const c1 = await one<string>(A, 'SELECT public.start_conversation($1) AS r', [B])
    expect(await one<string>(B, 'SELECT public.start_conversation($1) AS r', [A])).toBe(c1)
    await rows(db, user(A), "INSERT INTO public.messages (conversation_id, content) VALUES ($1, 'Bonjour !')", [c1])
    const conv = await rows<{ title: string; last_text: string }>(db, user(B), 'SELECT title, last_text FROM public.my_conversations()')
    expect(conv).toEqual([{ title: 'Ava', last_text: 'Bonjour !' }])
    expect(await rows(db, user(C), 'SELECT * FROM public.conversation_names($1)', [c1])).toEqual([])
  })
  it('groupe : seulement des amies ; envoi refusé après un blocage dans une conversation privée', async () => {
    expect(await fails(db, user(A), "SELECT public.create_group('Équipe', ARRAY[$1]::uuid[])", [D])).toMatch(/réservé aux amis/)
    const g = await one<string>(A, "SELECT public.create_group('Équipe', ARRAY[$1]::uuid[]) AS r", [B])
    expect((await rows(db, user(B), 'SELECT user_id FROM public.conversation_members WHERE conversation_id = $1', [g]))).toHaveLength(2)
    const c1 = await one<string>(A, 'SELECT public.start_conversation($1) AS r', [B])
    await rows(db, user(B), 'SELECT public.block_user($1)', [A])
    expect(await fails(db, user(A), "INSERT INTO public.messages (conversation_id, content) VALUES ($1, 'Encore là ?')", [c1])).toMatch(/bloquée/)
  })
})

describe('Stories et purge physique', () => {
  it('fil des stories, puis purge des expirées avec la liste des fichiers à effacer (réservée au serveur)', async () => {
    await rows(db, user(A), "INSERT INTO public.stories (media_url) VALUES ($1)", [A + '/s1.jpg'])
    await rows(db, user(A), "INSERT INTO public.stories (media_url) VALUES ($1)", [A + '/s2.jpg'])
    await rows(db, service, "UPDATE public.stories SET created_at = NOW() - INTERVAL '25 hours', expires_at = NOW() - INTERVAL '61 minutes' WHERE media_url = $1", [A + '/s1.jpg'])
    expect((await rows<{ media_url: string }>(db, user(A), 'SELECT media_url FROM public.story_feed()')).map(r => r.media_url)).toEqual([A + '/s2.jpg'])
    expect(await rows(db, user(D), 'SELECT id FROM public.story_feed()')).toEqual([]) // pas amie : rien
    expect(await fails(db, user(A), 'SELECT * FROM public.purge_expired_stories()')).toMatch(/permission denied/)
    expect(await rows(db, service, 'SELECT * FROM public.purge_expired_stories()')).toEqual([{ media_url: A + '/s1.jpg' }])
    expect(await rows(db, service, 'SELECT media_url FROM public.stories')).toEqual([{ media_url: A + '/s2.jpg' }])
  })
})

describe('Défis par code', () => {
  it('rejoindre par code, classement visible des seules participantes', async () => {
    const [ch] = await rows<{ id: string; join_code: string }>(db, user(A), "INSERT INTO public.challenges (type, title) VALUES ('streak_7d', '7 jours de prière') RETURNING id, join_code")
    await rows(db, user(A), 'INSERT INTO public.challenge_participants (challenge_id) VALUES ($1)', [ch.id])
    expect(await one(D, 'SELECT public.join_challenge($1) AS r', [ch.join_code.toLowerCase()])).toBe(ch.id)
    await rows(db, user(D), 'UPDATE public.challenge_participants SET score = 3 WHERE challenge_id = $1', [ch.id])
    expect((await rows<{ score: number }>(db, user(A), 'SELECT score FROM public.challenge_board($1)', [ch.id])).map(r => r.score)).toEqual([3, 0])
    expect(await rows(db, user(B), 'SELECT * FROM public.challenge_board($1)', [ch.id])).toEqual([])
    expect(await fails(db, user(D), 'UPDATE public.challenge_participants SET score = 5000 WHERE challenge_id = $1', [ch.id])).toMatch(/score_cap/)
  })
})

describe('Modération, inactivité, statistiques', () => {
  it('notices : chacune ne lit que les siennes et ne peut que les marquer lues', async () => {
    await rows(db, service, "INSERT INTO public.user_notices (user_id, kind, body) VALUES ($1, 'moderation_decision', 'Votre story a été retirée : contenu contraire aux règles.')", [B])
    expect(await rows(db, user(A), 'SELECT id FROM public.user_notices')).toEqual([])
    expect(await rows(db, user(B), 'SELECT kind FROM public.user_notices')).toEqual([{ kind: 'moderation_decision' }])
    expect(await fails(db, user(B), "UPDATE public.user_notices SET body = 'x'")).toMatch(/permission denied/)
    expect(await fails(db, user(B), 'UPDATE public.user_notices SET read_at = NOW()')).toBeNull()
  })
  it('comptes inactifs : prévenus 30 jours avant les 3 ans, supprimés ensuite ; jamais un administrateur', async () => {
    await rows(db, service, "UPDATE public.profiles SET last_active_at = NOW() - INTERVAL '3 years' + INTERVAL '10 days' WHERE id = $1", [C])
    await rows(db, service, "UPDATE public.profiles SET last_active_at = NOW() - INTERVAL '4 years' WHERE id = $1", [D])
    await rows(db, service, "INSERT INTO public.user_notices (user_id, kind, body, created_at) VALUES ($1, 'inactivity_warning', 'Votre compte sera supprimé dans 30 jours.', NOW() - INTERVAL '40 days')", [D])
    const r = await rows<{ user_id: string; action: string }>(db, service, 'SELECT * FROM public.inactive_accounts() ORDER BY action')
    expect(r).toEqual([{ user_id: D, action: 'delete' }, { user_id: C, action: 'warn' }])
    expect(await fails(db, user(A), 'SELECT * FROM public.inactive_accounts()')).toMatch(/permission denied/)
  })
  it('statistiques sociales réservées aux administrateurs', async () => {
    expect(await fails(db, user(A), 'SELECT public.admin_social_metrics()')).toMatch(/Réservé aux administrateurs/)
    await rows(db, service, "UPDATE public.profiles SET role = 'admin' WHERE id = $1", [A])
    const m = await one<Record<string, number>>(A, 'SELECT public.admin_social_metrics() AS r')
    expect(Object.keys(m).sort()).toEqual(['challenges_active', 'cohort_7d', 'friendships', 'mau', 'messages_7d', 'new_7d', 'reports_pending', 'retained_7d', 'stories_live', 'wau']); expect(m.reports_pending).toBe(0)
  })
})
