// @vitest-environment node
// Tests de sécurité de la base (cahier des charges 7.4) exécutés sur un vrai PostgreSQL 16 (PGlite) avec les migrations réelles.
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { A, B, C, anon, fails, freshDb, rows, service, signUp, user } from './pgkit'

let db: PGlite
const SEALED = 'BLV1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
const grant = (uid: string, type: string, granted = true) =>
  rows(db, user(uid), 'INSERT INTO public.user_consents (user_id, consent_type, granted) VALUES ($1, $2, $3) ON CONFLICT (user_id, consent_type) DO UPDATE SET granted = EXCLUDED.granted', [uid, type, granted])

beforeAll(async () => {
  db = await freshDb()
  await signUp(db, A, 'a@test.dev', { full_name: 'Ada' })
  await signUp(db, B, 'b@test.dev', { name: 'Bob', locale: 'en-GB' })
  await signUp(db, C, 'c@test.dev')
}, 60_000)

describe('Socle : RLS sur 100 % des tables', () => {
  it('toutes les tables du schéma public ont RLS activée', async () => {
    const r = await rows<{ relname: string }>(db, service, "SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity")
    expect(r).toEqual([])
    const n = await rows<{ n: number }>(db, service, "SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'")
    expect(n[0].n).toBe(35) // à mettre à jour à chaque nouvelle table (oblige à relire sa politique)
  })

  it('les 7 tables oubliées par le cahier des charges sont bien protégées', async () => {
    const names = ['library_books', 'elegance_lessons', 'shopping_items', 'conversations', 'conversation_members', 'referrals', 'affiliate_clicks']
    const r = await rows<{ relname: string; relrowsecurity: boolean }>(db, service, 'SELECT relname, relrowsecurity FROM pg_class WHERE relname = ANY($1)', [names])
    expect(r).toHaveLength(7)
    expect(r.every(x => x.relrowsecurity)).toBe(true)
  })

  it('le rôle anonyme ne lit aucune table Believe', async () => {
    expect(await fails(db, anon, 'SELECT * FROM public.profiles')).toMatch(/permission denied/)
    expect(await fails(db, anon, 'SELECT * FROM public.shopping_items')).toMatch(/permission denied/)
  })

  it('les 4 buckets existent avec la bonne visibilité', async () => {
    const r = await rows<{ id: string; public: boolean }>(db, service, 'SELECT id, public FROM storage.buckets ORDER BY id')
    expect(r).toEqual([
      { id: 'academy-audio', public: false }, { id: 'avatars', public: false },
      { id: 'shopping-assets', public: true }, { id: 'stories-media', public: false },
    ])
  })
})

describe('Profils : création automatique et anti-élévation de privilèges', () => {
  it('le profil est créé à l’inscription avec les valeurs par défaut sûres', async () => {
    const [p] = await rows<{ role: string; subscription_tier: string; full_name: string; language: string }>(db, user(A), 'SELECT role, subscription_tier, full_name, language FROM public.profiles WHERE id = $1', [A])
    expect(p).toMatchObject({ role: 'user', subscription_tier: 'free', full_name: 'Ada', language: 'fr' })
    const [b] = await rows<{ language: string }>(db, user(B), 'SELECT language FROM public.profiles WHERE id = $1', [B])
    expect(b.language).toBe('en')
  })

  it('un utilisateur ne voit que son propre profil', async () => {
    const r = await rows(db, user(A), 'SELECT id FROM public.profiles')
    expect(r).toEqual([{ id: A }])
  })

  it('un utilisateur peut modifier son nom et sa langue', async () => {
    expect(await fails(db, user(A), "UPDATE public.profiles SET full_name = 'Ada L.', language = 'en' WHERE id = $1", [A])).toBeNull()
  })

  it.each([
    ["role = 'admin'"],
    ["subscription_tier = 'pro'"],
    ["stripe_customer_id = 'cus_123'"],
    ["pro_trial_ends_at = NOW() + INTERVAL '1 year'"],
    ['is_suspended = true'],
    ["email = 'x@evil.dev'"],
  ])('interdit au client : %s', async set => {
    const err = await fails(db, user(A), `UPDATE public.profiles SET ${set} WHERE id = $1`, [A])
    expect(err).toMatch(/permission denied|Interdit/)
    const [p] = await rows<{ role: string; subscription_tier: string }>(db, service, 'SELECT role, subscription_tier FROM public.profiles WHERE id = $1', [A])
    expect(p).toMatchObject({ role: 'user', subscription_tier: 'free' })
  })

  it('le trigger bloque aussi l’élévation même si le privilège de colonne était accordé par erreur', async () => {
    await db.exec('GRANT UPDATE (role, subscription_tier) ON public.profiles TO authenticated')
    try {
      expect(await fails(db, user(A), "UPDATE public.profiles SET role = 'admin' WHERE id = $1", [A])).toMatch(/réservée à la gestion serveur/)
      expect(await fails(db, user(A), "UPDATE public.profiles SET subscription_tier = 'pro' WHERE id = $1", [A])).toMatch(/service de paiement/)
    } finally {
      await db.exec('REVOKE UPDATE (role, subscription_tier) ON public.profiles FROM authenticated')
    }
  })

  it('un utilisateur ne peut pas modifier le profil d’un autre', async () => {
    await rows(db, user(B), "UPDATE public.profiles SET full_name = 'pirate' WHERE id = $1", [A])
    const [p] = await rows<{ full_name: string }>(db, service, 'SELECT full_name FROM public.profiles WHERE id = $1', [A])
    expect(p.full_name).not.toBe('pirate')
  })

  it('le serveur (service_role) peut attribuer Pro', async () => {
    expect(await fails(db, service, "UPDATE public.profiles SET subscription_tier = 'pro', subscription_source = 'stripe' WHERE id = $1", [C])).toBeNull()
    const [r] = await rows<{ ok: boolean }>(db, user(C), 'SELECT public.has_pro_access() AS ok')
    expect(r.ok).toBe(true)
  })

  it('accès Pro par essai de parrainage tant que pro_trial_ends_at n’est pas dépassé', async () => {
    await rows(db, service, "UPDATE public.profiles SET pro_trial_ends_at = NOW() + INTERVAL '14 days' WHERE id = $1", [B])
    expect((await rows<{ ok: boolean }>(db, user(B), 'SELECT public.has_pro_access() AS ok'))[0].ok).toBe(true)
    await rows(db, service, "UPDATE public.profiles SET pro_trial_ends_at = NOW() - INTERVAL '1 minute' WHERE id = $1", [B])
    expect((await rows<{ ok: boolean }>(db, user(B), 'SELECT public.has_pro_access() AS ok'))[0].ok).toBe(false)
  })

  it('profil corps/cheveux refusé sans consentement body_hair, effacé au retrait', async () => {
    expect(await fails(db, user(A), `UPDATE public.profiles SET body_hair_profile_json = '{"hair":"boucles"}' WHERE id = $1`, [A])).toMatch(/Consentement requis/)
    await grant(A, 'body_hair')
    expect(await fails(db, user(A), `UPDATE public.profiles SET body_hair_profile_json = '{"hair":"boucles"}' WHERE id = $1`, [A])).toBeNull()
    await grant(A, 'body_hair', false)
    const [p] = await rows<{ body_hair_profile_json: Record<string, unknown> }>(db, user(A), 'SELECT body_hair_profile_json FROM public.profiles WHERE id = $1', [A])
    expect(p.body_hair_profile_json).toEqual({})
  })
})

describe('Données Art. 9 : isolation stricte et consentement', () => {
  it('aucun utilisateur ne lit les prières d’un autre (cahier des charges 7.4, test 1)', async () => {
    await rows(db, service, "INSERT INTO public.prayers_gratitude (user_id, type, content) VALUES ($1, 'prayer', $2)", [A, SEALED])
    expect(await rows(db, user(B), 'SELECT * FROM public.prayers_gratitude')).toEqual([])
    expect(await rows(db, user(A), 'SELECT id FROM public.prayers_gratitude')).toHaveLength(1)
    await rows(db, user(B), 'DELETE FROM public.prayers_gratitude')
    expect(await rows(db, service, 'SELECT id FROM public.prayers_gratitude WHERE user_id = $1', [A])).toHaveLength(1)
  })

  it('une prière en clair est refusée par la base, même pour le serveur', async () => {
    expect(await fails(db, service, "INSERT INTO public.prayers_gratitude (user_id, type, content) VALUES ($1, 'prayer', 'Seigneur…')", [A])).toMatch(/check constraint/)
  })

  it('sauvegarde cloud des prières : réservée à Pro avec consentement « prières »', async () => {
    const ins = "INSERT INTO public.prayers_gratitude (user_id, type, content) VALUES ($1, 'gratitude', $2)"
    expect(await fails(db, user(A), ins, [A, SEALED])).toMatch(/row-level security/) // gratuit
    expect(await fails(db, user(C), ins, [C, SEALED])).toMatch(/row-level security/) // Pro sans consentement
    await grant(C, 'spiritual_prayers')
    expect(await fails(db, user(C), ins, [C, SEALED])).toBeNull()
    expect(await fails(db, user(C), ins, [A, SEALED])).toMatch(/row-level security/) // au nom d'un autre
  })

  it('données de santé : aucun accès croisé, écriture seulement avec consentement health_sport', async () => {
    const ins = "INSERT INTO public.steps_logs (user_id, date, step_count) VALUES ($1, '2026-11-01', 8000)"
    expect(await fails(db, user(B), ins, [B])).toMatch(/row-level security/)
    await grant(B, 'health_sport')
    expect(await fails(db, user(B), ins, [B])).toBeNull()
    expect(await rows(db, user(A), 'SELECT * FROM public.steps_logs')).toEqual([])
    expect(await fails(db, user(A), "INSERT INTO public.health_profiles (user_id, weight_kg) VALUES ($1, 70)", [A])).toMatch(/row-level security/)
    expect(await rows(db, user(A), 'SELECT * FROM public.health_profiles')).toEqual([])
  })

  it('chaque octroi et retrait de consentement est journalisé et horodaté', async () => {
    const ev = await rows<{ consent_type: string; granted: boolean; created_at: string }>(db, user(A), 'SELECT consent_type, granted, created_at FROM public.user_consent_events ORDER BY created_at')
    expect(ev.filter(e => e.consent_type === 'body_hair').map(e => e.granted)).toEqual([true, false])
    expect(ev.every(e => !!e.created_at)).toBe(true)
    expect(await fails(db, user(A), 'DELETE FROM public.user_consent_events')).toMatch(/permission denied/)
    expect(await rows(db, user(B), 'SELECT * FROM public.user_consent_events WHERE user_id = $1', [A])).toEqual([])
  })
})

describe('Habitudes : propriété et limite de l’offre gratuite', () => {
  it('3 habitudes personnalisées au plus en gratuit, illimité pour Pro et pour la migration serveur', async () => {
    const ins = "INSERT INTO public.habits (user_id, title, is_custom) VALUES ($1, $2, true)"
    for (const t of ['h1', 'h2', 'h3']) expect(await fails(db, user(A), ins, [A, t])).toBeNull()
    expect(await fails(db, user(A), ins, [A, 'h4'])).toMatch(/LIMIT_FREE_HABITS/)
    expect(await fails(db, user(A), "INSERT INTO public.habits (user_id, title, is_custom) VALUES ($1, 'suggestion', false)", [A])).toBeNull()
    expect(await fails(db, service, ins, [A, 'h4 migrée'])).toBeNull()
    for (const t of ['p1', 'p2', 'p3', 'p4']) expect(await fails(db, user(C), ins, [C, t])).toBeNull()
  })

  it('impossible de journaliser l’habitude d’un autre utilisateur', async () => {
    const [h] = await rows<{ id: string }>(db, user(A), 'SELECT id FROM public.habits LIMIT 1')
    expect(await fails(db, user(B), "INSERT INTO public.habit_logs (user_id, habit_id, completed_date) VALUES ($1, $2, '2026-11-02')", [B, h.id])).toMatch(/introuvable/)
    expect(await fails(db, user(B), "INSERT INTO public.habit_logs (user_id, habit_id, completed_date) VALUES ($1, $2, '2026-11-02')", [A, h.id])).toMatch(/row-level security/)
    expect(await fails(db, user(A), "INSERT INTO public.habit_logs (user_id, habit_id, completed_date) VALUES ($1, $2, '2026-11-02')", [A, h.id])).toBeNull()
    expect(await rows(db, user(B), 'SELECT * FROM public.habits')).toEqual([])
  })
})

describe('Social : amitiés, stories et messages', () => {
  it('une demande d’ami ne peut pas s’auto-accepter ; seul le destinataire accepte', async () => {
    expect(await fails(db, user(A), "INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'accepted')", [A, B])).toMatch(/commence en attente/)
    expect(await fails(db, user(A), 'INSERT INTO public.friendships (requester_id, addressee_id) VALUES ($1, $2)', [A, B])).toBeNull()
    expect(await fails(db, user(A), "UPDATE public.friendships SET status = 'accepted'")).toMatch(/seul le destinataire/)
    expect(await fails(db, user(B), 'INSERT INTO public.friendships (requester_id, addressee_id) VALUES ($1, $2)', [B, A])).toMatch(/duplicate key/)
    expect(await fails(db, user(B), "UPDATE public.friendships SET status = 'accepted'")).toBeNull()
    expect(await rows(db, user(C), 'SELECT * FROM public.friendships')).toEqual([])
  })

  it('stories : visibles par les amis acceptés seulement, média dans le dossier de l’auteur', async () => {
    expect(await fails(db, user(A), 'INSERT INTO public.stories (user_id, media_url) VALUES ($1, $2)', [A, B + '/x.jpg'])).toMatch(/hors du dossier/)
    expect(await fails(db, user(A), 'INSERT INTO public.stories (user_id, media_url) VALUES ($1, $2)', [A, A + '/s1.jpg'])).toBeNull()
    expect(await rows(db, user(B), 'SELECT media_url FROM public.stories')).toEqual([{ media_url: A + '/s1.jpg' }])
    expect(await rows(db, user(C), 'SELECT * FROM public.stories')).toEqual([])
    expect(await fails(db, user(A), "UPDATE public.stories SET expires_at = NOW() + INTERVAL '30 days'")).toMatch(/gérée par le serveur/)
  })

  it('blocage : la story n’est plus visible et seul l’auteur du blocage peut le lever', async () => {
    expect(await fails(db, user(B), "UPDATE public.friendships SET status = 'blocked'")).toBeNull()
    expect(await rows(db, user(B), 'SELECT * FROM public.stories')).toEqual([])
    expect(await fails(db, user(A), "UPDATE public.friendships SET status = 'pending'")).toMatch(/auteur du blocage/)
  })

  it('messages : seuls les membres lisent et écrivent ; aucun membre ajouté par le client', async () => {
    const [conv] = await rows<{ id: string }>(db, service, 'INSERT INTO public.conversations (created_by) VALUES ($1) RETURNING id', [A])
    await rows(db, service, 'INSERT INTO public.conversation_members (conversation_id, user_id) VALUES ($1, $2), ($1, $3)', [conv.id, A, C])
    expect(await fails(db, user(B), 'INSERT INTO public.conversation_members (conversation_id, user_id) VALUES ($1, $2)', [conv.id, B])).toMatch(/permission denied/)
    expect(await fails(db, user(B), "INSERT INTO public.messages (conversation_id, sender_id, content) VALUES ($1, $2, 'intrus')", [conv.id, B])).toMatch(/row-level security/)
    expect(await fails(db, user(A), "INSERT INTO public.messages (conversation_id, sender_id, content) VALUES ($1, $2, 'bonjour')", [conv.id, A])).toBeNull()
    expect(await rows(db, user(C), 'SELECT content FROM public.messages')).toEqual([{ content: 'bonjour' }])
    expect(await rows(db, user(B), 'SELECT * FROM public.messages')).toEqual([])
    expect(await fails(db, user(A), "UPDATE public.messages SET content = 'modifié'")).toMatch(/ne peut être que supprimé/)
    expect(await fails(db, user(A), 'UPDATE public.messages SET deleted_at = NOW()')).toBeNull()
  })

  it('signalement DSA : tout le monde signale, personne ne lit les signalements des autres', async () => {
    expect(await fails(db, user(C), "INSERT INTO public.moderation_reports (reporter_id, target_type, target_id, reason) VALUES ($1, 'user', $2, 'spam')", [C, A])).toBeNull()
    expect(await fails(db, user(C), "INSERT INTO public.moderation_reports (reporter_id, target_type, target_id, reason, status) VALUES ($1, 'user', $2, 'x', 'dismissed')", [C, A])).toMatch(/row-level security/)
    expect(await rows(db, user(A), 'SELECT * FROM public.moderation_reports')).toEqual([])
  })
})

describe('Contenus, tables système et Storage', () => {
  it('contenu premium invisible en gratuit, visible en Pro ; écriture réservée aux admins', async () => {
    await rows(db, service, "INSERT INTO public.recipes (title, image_url, is_premium) VALUES ('Base', 'https://x/1.jpg', false), ('Avancée', 'https://x/2.jpg', true)")
    expect((await rows<{ title: string }>(db, user(A), 'SELECT title FROM public.recipes')).map(r => r.title)).toEqual(['Base'])
    expect(await rows(db, user(C), 'SELECT title FROM public.recipes')).toHaveLength(2)
    expect(await fails(db, user(A), "INSERT INTO public.recipes (title, image_url) VALUES ('x', 'https://x/3.jpg')")).toMatch(/row-level security/)
    expect(await fails(db, user(A), "INSERT INTO public.shopping_items (space, title, image_url, affiliate_url, merchant_name, composition) VALUES ('elegance', 'Manteau', 'https://x', 'https://m', 'M', '100% laine')")).toMatch(/row-level security/)
  })

  it('un admin gère les articles shopping ; la composition textile est obligatoire en Élégance', async () => {
    await rows(db, service, "UPDATE public.profiles SET role = 'admin' WHERE id = $1", [B])
    expect(await fails(db, user(B), "INSERT INTO public.shopping_items (space, title, image_url, affiliate_url, merchant_name) VALUES ('elegance', 'Manteau', 'https://x', 'https://m', 'M')")).toMatch(/check constraint/)
    expect(await fails(db, user(B), "INSERT INTO public.shopping_items (space, title, image_url, affiliate_url, merchant_name, composition) VALUES ('elegance', 'Manteau', 'https://x', 'https://m', 'M', '100% laine vierge')")).toBeNull()
    await rows(db, service, "UPDATE public.profiles SET role = 'user' WHERE id = $1", [B])
  })

  it('bibliothèque : 1 fiche débloquée par mois en gratuit (gardée ensuite), le mois suivant = un autre choix', async () => {
    const [b1] = await rows<{ id: string }>(db, service, "INSERT INTO public.library_books (title, author, summary) VALUES ('L1', 'X', 'r') RETURNING id")
    const [b2] = await rows<{ id: string }>(db, service, "INSERT INTO public.library_books (title, author, summary) VALUES ('L2', 'X', 'r') RETURNING id")
    expect(await rows(db, user(A), 'SELECT id FROM public.library_books WHERE is_premium')).toEqual([])
    expect((await rows<{ ok: boolean }>(db, user(A), 'SELECT public.unlock_library_book($1) AS ok', [b1.id]))[0].ok).toBe(true)
    expect((await rows<{ ok: boolean }>(db, user(A), 'SELECT public.unlock_library_book($1) AS ok', [b2.id]))[0].ok).toBe(false)
    expect(await rows(db, user(A), 'SELECT id FROM public.library_books WHERE is_premium')).toEqual([{ id: b1.id }])
    await rows(db, service, "UPDATE public.library_unlocks SET unlock_month = (unlock_month - INTERVAL '1 month')::date WHERE user_id = $1", [A]) // c'était le mois dernier
    expect((await rows<{ ok: boolean }>(db, user(A), 'SELECT public.unlock_library_book($1) AS ok', [b2.id]))[0].ok).toBe(true)
    expect((await rows(db, user(A), 'SELECT id FROM public.library_books WHERE is_premium ORDER BY title'))).toHaveLength(2)
  })

  it('tables système inaccessibles au client', async () => {
    expect(await fails(db, user(A), "INSERT INTO public.stripe_webhook_events (event_id, provider, event_type) VALUES ('evt', 'stripe', 'x')")).toMatch(/permission denied/)
    expect(await fails(db, user(A), "INSERT INTO public.ai_usage_logs (user_id, feature) VALUES ($1, 'x')", [A])).toMatch(/permission denied/)
    expect(await fails(db, user(A), 'SELECT * FROM public.stripe_webhook_events')).toMatch(/permission denied/)
    expect(await rows(db, user(A), 'SELECT * FROM public.audit_logs')).toEqual([])
  })

  it('Storage : écriture dans son propre dossier uniquement', async () => {
    const ins = 'INSERT INTO storage.objects (bucket_id, name) VALUES ($1, $2)'
    expect(await fails(db, user(A), ins, ['avatars', A + '/me.png'])).toBeNull()
    expect(await fails(db, user(A), ins, ['avatars', B + '/me.png'])).toMatch(/row-level security/)
    expect(await fails(db, user(A), ins, ['stories-media', B + '/x.jpg'])).toMatch(/row-level security/)
    expect(await fails(db, user(A), ins, ['shopping-assets', 'x.jpg'])).toMatch(/row-level security/)
    expect(await fails(db, user(A), ins, ['academy-audio', 'a.mp3'])).toMatch(/row-level security/)
  })
})
