-- Lot 5 : amis (code ami), conversations privées et groupes, défis à rejoindre par code, blocage, notices de modération (DSA),
-- dernière activité (purge des comptes inactifs depuis 3 ans), purge physique des stories expirées.
-- Toutes les fonctions sont SECURITY DEFINER avec search_path vide, et vérifient l'identité (auth.uid()). Idempotente.

-- ------------------------------------------------------------------ Amis
-- Un compte bloqué ne peut pas effacer le blocage en supprimant la relation (puis redemander) : la suppression est réservée
-- aux relations non bloquées, ou à l'auteur du blocage.
DROP POLICY IF EXISTS manage_friendships ON public.friendships;
DROP POLICY IF EXISTS friendships_select ON public.friendships;
DROP POLICY IF EXISTS friendships_insert ON public.friendships;
DROP POLICY IF EXISTS friendships_update ON public.friendships;
DROP POLICY IF EXISTS friendships_delete ON public.friendships;
CREATE POLICY friendships_select ON public.friendships FOR SELECT TO authenticated USING (auth.uid() = requester_id OR auth.uid() = addressee_id);
CREATE POLICY friendships_insert ON public.friendships FOR INSERT TO authenticated WITH CHECK (auth.uid() = requester_id);
CREATE POLICY friendships_update ON public.friendships FOR UPDATE TO authenticated
    USING (auth.uid() = requester_id OR auth.uid() = addressee_id) WITH CHECK (auth.uid() = requester_id OR auth.uid() = addressee_id);
CREATE POLICY friendships_delete ON public.friendships FOR DELETE TO authenticated
    USING ((auth.uid() = requester_id OR auth.uid() = addressee_id) AND (status <> 'blocked' OR blocked_by = auth.uid()));

/** Prénom affiché aux amis (jamais l'e-mail). */
CREATE OR REPLACE FUNCTION public.public_name(p_user UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT COALESCE(NULLIF(split_part(btrim(p.full_name), ' ', 1), ''), 'Membre Believe') FROM public.profiles p WHERE p.id = p_user;
$$;
REVOKE ALL ON FUNCTION public.public_name(UUID) FROM PUBLIC, anon;

/** Demande d'ami par le code ami (le code de parrainage du profil). Réponse volontairement neutre si le code est inconnu ou bloqué. */
CREATE OR REPLACE FUNCTION public.request_friend(p_code TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    uid UUID := auth.uid();
    other UUID;
    f public.friendships;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501'; END IF;
    SELECT id INTO other FROM public.profiles WHERE referral_code = upper(btrim(COALESCE(p_code, ''))) AND NOT is_suspended;
    IF other IS NULL OR other = uid THEN RETURN 'not_found'; END IF;
    SELECT * INTO f FROM public.friendships
     WHERE LEAST(requester_id, addressee_id) = LEAST(uid, other) AND GREATEST(requester_id, addressee_id) = GREATEST(uid, other);
    IF f.id IS NULL THEN
        INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES (uid, other, 'pending');
        RETURN 'requested';
    END IF;
    IF f.status = 'blocked' THEN RETURN 'not_found'; END IF;
    IF f.status = 'accepted' THEN RETURN 'already_friends'; END IF;
    IF f.addressee_id = uid THEN
        UPDATE public.friendships SET status = 'accepted' WHERE id = f.id;
        RETURN 'accepted';
    END IF;
    RETURN 'already_requested';
END;
$$;
REVOKE ALL ON FUNCTION public.request_friend(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_friend(TEXT) TO authenticated;

/** Mes relations, avec le prénom de l'autre personne (le profil des autres n'est jamais lisible directement). */
CREATE OR REPLACE FUNCTION public.my_friends()
RETURNS TABLE (friendship_id UUID, user_id UUID, name TEXT, status TEXT, incoming BOOLEAN, can_view_stories BOOLEAN, blocked_by_me BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT f.id,
           CASE WHEN f.requester_id = auth.uid() THEN f.addressee_id ELSE f.requester_id END,
           public.public_name(CASE WHEN f.requester_id = auth.uid() THEN f.addressee_id ELSE f.requester_id END),
           f.status, f.addressee_id = auth.uid(), f.can_view_stories, f.blocked_by = auth.uid()
      FROM public.friendships f
     WHERE (f.requester_id = auth.uid() OR f.addressee_id = auth.uid())
       AND (f.status <> 'blocked' OR f.blocked_by = auth.uid())
     ORDER BY f.status, f.updated_at DESC;
$$;
REVOKE ALL ON FUNCTION public.my_friends() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_friends() TO authenticated;

/** Bloquer quelqu'un (bouton « Bloquer » des stories, messages et profils) : crée la relation si besoin. */
CREATE OR REPLACE FUNCTION public.block_user(p_user UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); fid UUID;
BEGIN
    IF uid IS NULL OR p_user IS NULL OR p_user = uid THEN RAISE EXCEPTION 'Interdit.' USING ERRCODE = '42501'; END IF;
    SELECT id INTO fid FROM public.friendships
     WHERE LEAST(requester_id, addressee_id) = LEAST(uid, p_user) AND GREATEST(requester_id, addressee_id) = GREATEST(uid, p_user);
    IF fid IS NULL THEN
        INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES (uid, p_user, 'blocked');
    ELSE
        UPDATE public.friendships SET status = 'blocked' WHERE id = fid AND (status <> 'blocked' OR blocked_by = uid);
    END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.block_user(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.block_user(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_blocked_between(a UUID, b UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (SELECT 1 FROM public.friendships f WHERE f.status = 'blocked'
                    AND LEAST(f.requester_id, f.addressee_id) = LEAST(a, b) AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(a, b));
$$;

-- ------------------------------------------------------------------ Conversations
/** Conversation privée avec une amie (réutilisée si elle existe). */
CREATE OR REPLACE FUNCTION public.start_conversation(p_other UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); cid UUID;
BEGIN
    IF uid IS NULL OR NOT public.are_friends(uid, p_other) THEN
        RAISE EXCEPTION 'Interdit: conversation réservée aux amis.' USING ERRCODE = '42501';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('conv:' || LEAST(uid, p_other)::text || GREATEST(uid, p_other)::text));
    SELECT c.id INTO cid FROM public.conversations c
     WHERE NOT c.is_group
       AND EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id = c.id AND m.user_id = uid)
       AND EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id = c.id AND m.user_id = p_other)
     LIMIT 1;
    IF cid IS NULL THEN
        INSERT INTO public.conversations (is_group, created_by) VALUES (false, uid) RETURNING id INTO cid;
        INSERT INTO public.conversation_members (conversation_id, user_id) VALUES (cid, uid), (cid, p_other);
    END IF;
    RETURN cid;
END;
$$;
REVOKE ALL ON FUNCTION public.start_conversation(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_conversation(UUID) TO authenticated;

/** Groupe (2 à 20 amies). */
CREATE OR REPLACE FUNCTION public.create_group(p_name TEXT, p_members UUID[])
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); cid UUID; m UUID;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501'; END IF;
    IF char_length(btrim(COALESCE(p_name, ''))) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Nom de groupe invalide.' USING ERRCODE = '22023'; END IF;
    IF cardinality(p_members) NOT BETWEEN 1 AND 19 THEN RAISE EXCEPTION 'Un groupe compte de 2 à 20 personnes.' USING ERRCODE = '22023'; END IF;
    FOREACH m IN ARRAY p_members LOOP
        IF NOT public.are_friends(uid, m) THEN RAISE EXCEPTION 'Interdit: groupe réservé aux amis.' USING ERRCODE = '42501'; END IF;
    END LOOP;
    INSERT INTO public.conversations (is_group, name, created_by) VALUES (true, btrim(p_name), uid) RETURNING id INTO cid;
    INSERT INTO public.conversation_members (conversation_id, user_id) SELECT cid, x FROM unnest(array_append(p_members, uid)) AS x ON CONFLICT DO NOTHING;
    RETURN cid;
END;
$$;
REVOKE ALL ON FUNCTION public.create_group(TEXT, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_group(TEXT, UUID[]) TO authenticated;

/** Mes conversations : titre (nom du groupe ou prénom de l'amie), dernier message, nombre de membres. */
CREATE OR REPLACE FUNCTION public.my_conversations()
RETURNS TABLE (conversation_id UUID, title TEXT, is_group BOOLEAN, last_at TIMESTAMPTZ, last_text TEXT, other_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT c.id,
           CASE WHEN c.is_group THEN c.name ELSE public.public_name(o.user_id) END,
           c.is_group,
           COALESCE(l.created_at, c.created_at),
           CASE WHEN l.deleted_at IS NOT NULL OR l.is_hidden_by_moderation THEN NULL ELSE left(l.content, 120) END,
           CASE WHEN c.is_group THEN NULL ELSE o.user_id END
      FROM public.conversations c
      JOIN public.conversation_members me ON me.conversation_id = c.id AND me.user_id = auth.uid()
      LEFT JOIN LATERAL (SELECT m.user_id FROM public.conversation_members m WHERE m.conversation_id = c.id AND m.user_id <> auth.uid() LIMIT 1) o ON true
      LEFT JOIN LATERAL (SELECT * FROM public.messages x WHERE x.conversation_id = c.id ORDER BY x.created_at DESC LIMIT 1) l ON true
     ORDER BY 4 DESC;
$$;
REVOKE ALL ON FUNCTION public.my_conversations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_conversations() TO authenticated;

/** Envoi refusé dans une conversation privée si l'une a bloqué l'autre. */
CREATE OR REPLACE FUNCTION public.guard_message_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF public.is_server_context() THEN RETURN NEW; END IF;
    NEW.is_hidden_by_moderation := false;
    NEW.deleted_at := NULL;
    NEW.created_at := NOW();
    IF public.is_conversation_member(NEW.conversation_id, NEW.sender_id)
       AND EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = NEW.conversation_id AND NOT c.is_group)
       AND EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id = NEW.conversation_id AND m.user_id <> NEW.sender_id
                    AND public.is_blocked_between(m.user_id, NEW.sender_id)) THEN
        RAISE EXCEPTION 'Interdit: conversation bloquée.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_message_insert_guard ON public.messages;
CREATE TRIGGER trg_message_insert_guard BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.guard_message_insert();

/** Prénom des auteurs des messages d'une conversation dont on est membre. */
CREATE OR REPLACE FUNCTION public.conversation_names(p_conv UUID)
RETURNS TABLE (user_id UUID, name TEXT) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT m.user_id, public.public_name(m.user_id) FROM public.conversation_members m
     WHERE m.conversation_id = p_conv AND public.is_conversation_member(p_conv);
$$;
REVOKE ALL ON FUNCTION public.conversation_names(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.conversation_names(UUID) TO authenticated;

-- Temps réel : les nouveaux messages sont diffusés (la RLS de lecture s'applique aussi au temps réel).
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
       AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
        EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.messages';
    END IF;
END $$;

-- ------------------------------------------------------------------ Stories
/** Stories visibles maintenant (les miennes et celles de mes amies), avec le prénom de l'autrice. */
CREATE OR REPLACE FUNCTION public.story_feed()
RETURNS TABLE (id UUID, user_id UUID, name TEXT, media_url TEXT, media_type TEXT, created_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, mine BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    -- Mêmes règles que la politique view_stories : les miennes, ou celles d'une amie qui me laisse voir ses stories.
    SELECT s.id, s.user_id, public.public_name(s.user_id), s.media_url, s.media_type, s.created_at, s.expires_at, s.user_id = auth.uid()
      FROM public.stories s
     WHERE s.expires_at > NOW()
       AND (s.user_id = auth.uid() OR (NOT s.is_hidden_by_moderation AND EXISTS (
            SELECT 1 FROM public.friendships f WHERE f.status = 'accepted' AND f.can_view_stories
               AND ((f.requester_id = auth.uid() AND f.addressee_id = s.user_id) OR (f.addressee_id = auth.uid() AND f.requester_id = s.user_id)))))
     ORDER BY s.user_id = auth.uid() DESC, s.created_at DESC
     LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.story_feed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.story_feed() TO authenticated;

/** Purge physique : supprime les stories expirées et renvoie les fichiers à effacer du stockage (appelée par la tâche planifiée). */
CREATE OR REPLACE FUNCTION public.purge_expired_stories()
RETURNS TABLE (media_url TEXT) LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
    DELETE FROM public.stories WHERE expires_at <= NOW() RETURNING media_url;
$$;
REVOKE ALL ON FUNCTION public.purge_expired_stories() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_stories() TO service_role;

-- ------------------------------------------------------------------ Défis et quiz à deux
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS join_code TEXT;
UPDATE public.challenges SET join_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)) WHERE join_code IS NULL;
ALTER TABLE public.challenges ALTER COLUMN join_code SET DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
ALTER TABLE public.challenges ALTER COLUMN join_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS challenges_join_code_idx ON public.challenges (join_code);
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ;
ALTER TABLE public.challenge_participants DROP CONSTRAINT IF EXISTS challenge_participants_score_cap;
ALTER TABLE public.challenge_participants ADD CONSTRAINT challenge_participants_score_cap CHECK (score <= 1000);

CREATE OR REPLACE FUNCTION public.join_challenge(p_code TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); cid UUID; owner UUID;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501'; END IF;
    SELECT id, created_by INTO cid, owner FROM public.challenges WHERE join_code = upper(btrim(COALESCE(p_code, '')));
    IF cid IS NULL OR public.is_blocked_between(uid, owner) THEN RETURN NULL; END IF;
    IF (SELECT count(*) FROM public.challenge_participants WHERE challenge_id = cid) >= 20 THEN RETURN NULL; END IF;
    INSERT INTO public.challenge_participants (challenge_id, user_id) VALUES (cid, uid) ON CONFLICT DO NOTHING;
    RETURN cid;
END;
$$;
REVOKE ALL ON FUNCTION public.join_challenge(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_challenge(TEXT) TO authenticated;

/** Classement d'un défi, visible des seules participantes. */
CREATE OR REPLACE FUNCTION public.challenge_board(p_challenge UUID)
RETURNS TABLE (user_id UUID, name TEXT, score INT, status TEXT, me BOOLEAN) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT p.user_id, public.public_name(p.user_id), p.score, p.status, p.user_id = auth.uid()
      FROM public.challenge_participants p
     WHERE p.challenge_id = p_challenge
       AND EXISTS (SELECT 1 FROM public.challenge_participants q WHERE q.challenge_id = p_challenge AND q.user_id = auth.uid())
     ORDER BY p.score DESC, p.joined_at;
$$;
REVOKE ALL ON FUNCTION public.challenge_board(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.challenge_board(UUID) TO authenticated;

-- ------------------------------------------------------------------ Modération (DSA) : décision motivée, notice à la personne concernée
ALTER TABLE public.moderation_reports ADD COLUMN IF NOT EXISTS decision_note TEXT;
ALTER TABLE public.moderation_reports ADD COLUMN IF NOT EXISTS target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.moderation_reports DROP CONSTRAINT IF EXISTS moderation_reports_decision_check;
ALTER TABLE public.moderation_reports ADD CONSTRAINT moderation_reports_decision_check CHECK (decision_note IS NULL OR char_length(decision_note) BETWEEN 10 AND 2000);

CREATE TABLE IF NOT EXISTS public.user_notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('moderation_decision', 'report_outcome', 'inactivity_warning')),
    body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at TIMESTAMPTZ
);
ALTER TABLE public.user_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_notices FROM anon, authenticated;
GRANT SELECT ON public.user_notices TO authenticated;
GRANT UPDATE (read_at) ON public.user_notices TO authenticated;
DROP POLICY IF EXISTS read_own_notices ON public.user_notices;
DROP POLICY IF EXISTS mark_own_notices ON public.user_notices;
CREATE POLICY read_own_notices ON public.user_notices FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY mark_own_notices ON public.user_notices FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT ALL ON public.user_notices TO service_role;

-- ------------------------------------------------------------------ Dernière activité (purge des comptes inactifs depuis 3 ans)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
CREATE OR REPLACE FUNCTION public.touch_activity()
RETURNS VOID LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
    UPDATE public.profiles SET last_active_at = NOW() WHERE id = auth.uid() AND last_active_at < NOW() - INTERVAL '12 hours';
$$;
REVOKE ALL ON FUNCTION public.touch_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.touch_activity() TO authenticated;

/** Comptes à prévenir (inactifs depuis 3 ans moins 30 jours) et comptes à supprimer (inactifs depuis 3 ans et prévenus). */
CREATE OR REPLACE FUNCTION public.inactive_accounts()
RETURNS TABLE (user_id UUID, action TEXT) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT p.id, CASE WHEN p.last_active_at < NOW() - INTERVAL '3 years'
                       AND EXISTS (SELECT 1 FROM public.user_notices n WHERE n.user_id = p.id AND n.kind = 'inactivity_warning' AND n.created_at < NOW() - INTERVAL '25 days')
                      THEN 'delete' ELSE 'warn' END
      FROM public.profiles p
     WHERE p.role <> 'admin' AND p.last_active_at < NOW() - INTERVAL '3 years' + INTERVAL '30 days'
       AND (p.last_active_at < NOW() - INTERVAL '3 years'
            OR NOT EXISTS (SELECT 1 FROM public.user_notices n WHERE n.user_id = p.id AND n.kind = 'inactivity_warning'))
     LIMIT 500;
$$;
REVOKE ALL ON FUNCTION public.inactive_accounts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.inactive_accounts() TO service_role;

-- ------------------------------------------------------------------ Statistiques du Back-Office V2
CREATE OR REPLACE FUNCTION public.admin_social_metrics()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NOT public.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs.' USING ERRCODE = '42501'; END IF;
    RETURN jsonb_build_object(
        'wau', (SELECT count(*) FROM public.profiles WHERE last_active_at > NOW() - INTERVAL '7 days'),
        'mau', (SELECT count(*) FROM public.profiles WHERE last_active_at > NOW() - INTERVAL '30 days'),
        'new_7d', (SELECT count(*) FROM public.profiles WHERE created_at > NOW() - INTERVAL '7 days'),
        'retained_7d', (SELECT count(*) FROM public.profiles WHERE created_at BETWEEN NOW() - INTERVAL '14 days' AND NOW() - INTERVAL '7 days' AND last_active_at > created_at + INTERVAL '7 days'),
        'cohort_7d', (SELECT count(*) FROM public.profiles WHERE created_at BETWEEN NOW() - INTERVAL '14 days' AND NOW() - INTERVAL '7 days'),
        'stories_live', (SELECT count(*) FROM public.stories WHERE expires_at > NOW()),
        'messages_7d', (SELECT count(*) FROM public.messages WHERE created_at > NOW() - INTERVAL '7 days'),
        'friendships', (SELECT count(*) FROM public.friendships WHERE status = 'accepted'),
        'reports_pending', (SELECT count(*) FROM public.moderation_reports WHERE status = 'pending'),
        'challenges_active', (SELECT count(*) FROM public.challenges WHERE ends_at IS NULL OR ends_at > NOW())
    );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_social_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_social_metrics() TO authenticated;
