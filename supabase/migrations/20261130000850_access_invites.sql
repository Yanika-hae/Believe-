-- Accès réservé aux adultes ayant accepté les documents légaux ; invitations par lien (amie, défi) ; modification d'un message.
-- Idempotente. Les colonnes ajoutées à profiles ne sont PAS modifiables par le client (droits de colonnes de la migration 0200) :
-- elles ne changent que par la fonction accept_terms(), qui vérifie l'âge et les documents.

-- ------------------------------------------------------------------ Acceptation des conditions
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS terms_version TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS adult_confirmed_at TIMESTAMPTZ;

-- Preuve d'acceptation (append-only) : version, documents, moment. Aucune date de naissance ni âge n'est conservé : seulement « majeur : oui ».
CREATE TABLE IF NOT EXISTS public.terms_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    version TEXT NOT NULL CHECK (char_length(version) BETWEEN 1 AND 40),
    documents TEXT[] NOT NULL,
    adult BOOLEAN NOT NULL CHECK (adult),
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS terms_acceptances_user_idx ON public.terms_acceptances (user_id, accepted_at DESC);
ALTER TABLE public.terms_acceptances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.terms_acceptances FROM anon, authenticated;
GRANT SELECT ON public.terms_acceptances TO authenticated;
GRANT ALL ON public.terms_acceptances TO service_role;
DROP POLICY IF EXISTS read_own_terms ON public.terms_acceptances;
CREATE POLICY read_own_terms ON public.terms_acceptances FOR SELECT TO authenticated USING (auth.uid() = user_id);

/** Les quatre documents à accepter avant tout accès. */
CREATE OR REPLACE FUNCTION public.accept_terms(p_version TEXT, p_age INT, p_docs TEXT[])
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    uid UUID := auth.uid();
    required TEXT[] := ARRAY['cgu_cgv', 'confidentialite', 'ia', 'rgpd'];
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501'; END IF;
    IF p_age IS NULL OR p_age < 18 THEN RAISE EXCEPTION 'Believe est réservé aux personnes de 18 ans ou plus.' USING ERRCODE = '42501'; END IF;
    IF p_age > 120 THEN RAISE EXCEPTION 'Âge invalide.' USING ERRCODE = '22023'; END IF;
    IF p_version IS NULL OR char_length(btrim(p_version)) NOT BETWEEN 1 AND 40 THEN RAISE EXCEPTION 'Version invalide.' USING ERRCODE = '22023'; END IF;
    IF NOT (COALESCE(p_docs, ARRAY[]::TEXT[]) @> required) THEN RAISE EXCEPTION 'Les quatre documents doivent être acceptés.' USING ERRCODE = '22023'; END IF;
    INSERT INTO public.terms_acceptances (user_id, version, documents, adult) VALUES (uid, btrim(p_version), required, true);
    UPDATE public.profiles SET terms_version = btrim(p_version), terms_accepted_at = NOW(), adult_confirmed_at = COALESCE(adult_confirmed_at, NOW()) WHERE id = uid;
    RETURN jsonb_build_object('ok', true, 'version', btrim(p_version));
END;
$$;
REVOKE ALL ON FUNCTION public.accept_terms(TEXT, INT, TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_terms(TEXT, INT, TEXT[]) TO authenticated;

/** État d'acceptation du compte connecté (appareil neuf : le compte existant n'a pas à tout réaccepter si la version est à jour). */
CREATE OR REPLACE FUNCTION public.my_terms()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT jsonb_build_object('version', p.terms_version, 'accepted_at', p.terms_accepted_at, 'adult', p.adult_confirmed_at IS NOT NULL)
      FROM public.profiles p WHERE p.id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.my_terms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_terms() TO authenticated;

CREATE OR REPLACE FUNCTION public.has_accepted_terms(p_user UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_user AND p.terms_version IS NOT NULL AND p.adult_confirmed_at IS NOT NULL AND NOT p.is_suspended);
$$;
REVOKE ALL ON FUNCTION public.has_accepted_terms(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_accepted_terms(UUID) TO authenticated;

-- Garde commune des fonctions sociales.
CREATE OR REPLACE FUNCTION public.require_terms()
RETURNS VOID LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501'; END IF;
    IF NOT public.has_accepted_terms(auth.uid()) THEN
        RAISE EXCEPTION 'Accès réservé aux personnes majeures ayant accepté les conditions.' USING ERRCODE = '42501';
    END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.require_terms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.require_terms() TO authenticated;

-- Écriture sociale refusée sans acceptation (stories, messages, défis, amitiés).
DROP POLICY IF EXISTS manage_stories ON public.stories;
CREATE POLICY manage_stories ON public.stories FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.has_accepted_terms());
DROP POLICY IF EXISTS manage_messages ON public.messages;
CREATE POLICY manage_messages ON public.messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id AND public.is_conversation_member(conversation_id) AND public.has_accepted_terms());
DROP POLICY IF EXISTS create_challenges ON public.challenges;
CREATE POLICY create_challenges ON public.challenges FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid() AND public.has_accepted_terms());
DROP POLICY IF EXISTS friendships_insert ON public.friendships;
CREATE POLICY friendships_insert ON public.friendships FOR INSERT TO authenticated WITH CHECK (auth.uid() = requester_id AND public.has_accepted_terms());

-- Les fonctions sociales de la migration 0800 exigent désormais l'acceptation.
CREATE OR REPLACE FUNCTION public.request_friend(p_code TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    uid UUID := auth.uid();
    other UUID;
    f public.friendships;
BEGIN
    PERFORM public.require_terms();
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

CREATE OR REPLACE FUNCTION public.start_conversation(p_other UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); cid UUID;
BEGIN
    PERFORM public.require_terms();
    IF NOT public.are_friends(uid, p_other) THEN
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

CREATE OR REPLACE FUNCTION public.create_group(p_name TEXT, p_members UUID[])
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); cid UUID; m UUID;
BEGIN
    PERFORM public.require_terms();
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

CREATE OR REPLACE FUNCTION public.join_challenge(p_code TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); cid UUID; owner UUID;
BEGIN
    PERFORM public.require_terms();
    SELECT id, created_by INTO cid, owner FROM public.challenges WHERE join_code = upper(btrim(COALESCE(p_code, '')));
    IF cid IS NULL OR public.is_blocked_between(uid, owner) THEN RETURN NULL; END IF;
    IF (SELECT count(*) FROM public.challenge_participants WHERE challenge_id = cid) >= 20 THEN RETURN NULL; END IF;
    INSERT INTO public.challenge_participants (challenge_id, user_id) VALUES (cid, uid) ON CONFLICT DO NOTHING;
    RETURN cid;
END;
$$;

-- ------------------------------------------------------------------ Invitations par lien
-- Le lien contient le code personnel de l'invitante : l'ouvrir puis accepter suffit (pas de code à saisir).
-- L'invitante a consenti en partageant son lien : l'amitié est donc créée directement (sauf blocage).
-- Le garde-fou des amitiés (trigger) ne laisse un client créer qu'une demande « en attente » : cette fonction le franchit
-- par un indicateur local à la transaction, posé uniquement après toutes les vérifications.
CREATE OR REPLACE FUNCTION public.guard_friendship()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF public.is_server_context() OR COALESCE(current_setting('believe.link_invite', true), '') = 'on' THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF NEW.requester_id <> auth.uid() THEN
            RAISE EXCEPTION 'Interdit: demande au nom d''un autre utilisateur.' USING ERRCODE = '42501';
        END IF;
        IF NEW.status = 'blocked' THEN
            NEW.blocked_by := auth.uid();
        ELSIF NEW.status <> 'pending' THEN
            RAISE EXCEPTION 'Interdit: une demande d''ami commence en attente.' USING ERRCODE = '42501';
        ELSE
            NEW.blocked_by := NULL;
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.requester_id IS DISTINCT FROM OLD.requester_id OR NEW.addressee_id IS DISTINCT FROM OLD.addressee_id THEN
        RAISE EXCEPTION 'Interdit: les membres d''une relation sont immuables.' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status = 'blocked' AND OLD.blocked_by IS DISTINCT FROM auth.uid() THEN
            RAISE EXCEPTION 'Interdit: seul l''auteur du blocage peut le lever.' USING ERRCODE = '42501';
        END IF;
        IF NEW.status = 'accepted' AND (OLD.status <> 'pending' OR OLD.addressee_id <> auth.uid()) THEN
            RAISE EXCEPTION 'Interdit: seul le destinataire accepte une demande.' USING ERRCODE = '42501';
        END IF;
        IF NEW.status = 'pending' AND OLD.status <> 'blocked' THEN
            RAISE EXCEPTION 'Interdit: transition invalide.' USING ERRCODE = '42501';
        END IF;
        NEW.blocked_by := CASE WHEN NEW.status = 'blocked' THEN auth.uid() ELSE NULL END;
    ELSIF NEW.blocked_by IS DISTINCT FROM OLD.blocked_by THEN
        RAISE EXCEPTION 'Interdit: colonne gérée par le serveur.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

/** Prénom de l'invitante, pour afficher « Bella t'invite » avant d'accepter (aucune autre donnée). NULL si le code est inconnu ou bloqué. */
CREATE OR REPLACE FUNCTION public.friend_invite_preview(p_code TEXT)
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE other UUID;
BEGIN
    PERFORM public.require_terms();
    SELECT id INTO other FROM public.profiles WHERE referral_code = upper(btrim(COALESCE(p_code, ''))) AND NOT is_suspended;
    IF other IS NULL OR other = auth.uid() OR public.is_blocked_between(auth.uid(), other) THEN RETURN NULL; END IF;
    RETURN public.public_name(other);
END;
$$;
REVOKE ALL ON FUNCTION public.friend_invite_preview(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.friend_invite_preview(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.accept_friend_invite(p_code TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid UUID := auth.uid(); other UUID; f public.friendships;
BEGIN
    PERFORM public.require_terms();
    SELECT id INTO other FROM public.profiles WHERE referral_code = upper(btrim(COALESCE(p_code, ''))) AND NOT is_suspended;
    IF other IS NULL OR other = uid THEN RETURN 'not_found'; END IF;
    SELECT * INTO f FROM public.friendships
     WHERE LEAST(requester_id, addressee_id) = LEAST(uid, other) AND GREATEST(requester_id, addressee_id) = GREATEST(uid, other);
    IF f.id IS NOT NULL AND f.status = 'blocked' THEN RETURN 'not_found'; END IF;
    IF f.id IS NOT NULL AND f.status = 'accepted' THEN RETURN 'already_friends'; END IF;
    PERFORM set_config('believe.link_invite', 'on', true);
    IF f.id IS NULL THEN
        INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES (other, uid, 'accepted');
    ELSE
        UPDATE public.friendships SET status = 'accepted' WHERE id = f.id;
    END IF;
    PERFORM set_config('believe.link_invite', 'off', true);
    RETURN 'accepted';
END;
$$;
REVOKE ALL ON FUNCTION public.accept_friend_invite(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_friend_invite(TEXT) TO authenticated;

/** Aperçu d'un défi avant de le rejoindre par lien. */
CREATE OR REPLACE FUNCTION public.challenge_preview(p_code TEXT)
RETURNS TABLE (id UUID, title TEXT, type TEXT, owner_name TEXT, participants INT, joined BOOLEAN)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    PERFORM public.require_terms();
    RETURN QUERY
    SELECT c.id, c.title, c.type, public.public_name(c.created_by),
           (SELECT count(*)::int FROM public.challenge_participants p WHERE p.challenge_id = c.id),
           EXISTS (SELECT 1 FROM public.challenge_participants p WHERE p.challenge_id = c.id AND p.user_id = auth.uid())
      FROM public.challenges c
     WHERE c.join_code = upper(btrim(COALESCE(p_code, ''))) AND NOT public.is_blocked_between(auth.uid(), c.created_by);
END;
$$;
REVOKE ALL ON FUNCTION public.challenge_preview(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.challenge_preview(TEXT) TO authenticated;

-- ------------------------------------------------------------------ Modifier un message (15 minutes, par son auteure)
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.guard_message_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF public.is_server_context() THEN RETURN NEW; END IF;
    IF COALESCE(current_setting('believe.edit', true), '') = 'on' THEN
        IF NEW.sender_id IS DISTINCT FROM OLD.sender_id OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
           OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.is_hidden_by_moderation IS DISTINCT FROM OLD.is_hidden_by_moderation
           OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
            RAISE EXCEPTION 'Interdit: seul le texte d''un message peut être modifié.' USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.content IS DISTINCT FROM OLD.content OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
       OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.is_hidden_by_moderation IS DISTINCT FROM OLD.is_hidden_by_moderation OR NEW.edited_at IS DISTINCT FROM OLD.edited_at THEN
        RAISE EXCEPTION 'Interdit: un message ne peut être que supprimé.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.edit_message(p_id UUID, p_content TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE m public.messages; txt TEXT := btrim(COALESCE(p_content, ''));
BEGIN
    PERFORM public.require_terms();
    IF char_length(txt) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'Message invalide.' USING ERRCODE = '22023'; END IF;
    SELECT * INTO m FROM public.messages WHERE id = p_id;
    IF m.id IS NULL OR m.sender_id <> auth.uid() THEN RAISE EXCEPTION 'Interdit.' USING ERRCODE = '42501'; END IF;
    IF m.deleted_at IS NOT NULL OR m.is_hidden_by_moderation THEN RAISE EXCEPTION 'Ce message ne peut plus être modifié.' USING ERRCODE = '42501'; END IF;
    IF m.created_at < NOW() - INTERVAL '15 minutes' THEN RAISE EXCEPTION 'Un message se modifie dans les 15 minutes.' USING ERRCODE = '42501'; END IF;
    PERFORM set_config('believe.edit', 'on', true);
    UPDATE public.messages SET content = txt, edited_at = NOW() WHERE id = p_id;
    PERFORM set_config('believe.edit', 'off', true);
END;
$$;
REVOKE ALL ON FUNCTION public.edit_message(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_message(UUID, TEXT) TO authenticated;
