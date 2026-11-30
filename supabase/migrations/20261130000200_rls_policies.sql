-- =====================================================================================
-- Believe — Lot 1 (Phase 1A) — 2/3 : Row Level Security sur 100 % des tables + privilèges.
-- Règle : sans politique explicite, un rôle client (anon / authenticated) ne voit RIEN.
-- service_role contourne RLS (Edge Functions uniquement, clé jamais exposée au client).
-- =====================================================================================

-- ------------------------------------------------------------------ Activation RLS (toutes les tables, sans exception)
DO $$
DECLARE
    t TEXT;
BEGIN
    FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    LOOP
        -- ENABLE (et non FORCE) : le propriétaire des fonctions SECURITY DEFINER (is_admin, triggers) doit pouvoir lire profiles sans récursion RLS.
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END LOOP;
END;
$$;

-- ------------------------------------------------------------------ Privilèges de base
-- Aucun accès anonyme aux tables Believe (le mode sans compte reste 100 % local).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Profils : défense en profondeur, en plus du trigger. Seules les colonnes éditables par l'utilisateur sont modifiables.
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, avatar_path, language, goal, body_hair_profile_json, permissions_json) ON public.profiles TO authenticated;

-- Journal des consentements : lecture seule pour le client (écrit par trigger).
REVOKE INSERT, UPDATE, DELETE ON public.user_consent_events FROM authenticated;
-- Tables système : aucun droit client.
REVOKE ALL ON public.ai_usage_logs, public.stripe_webhook_events, public.audit_logs, public.affiliate_clicks, public.referrals, public.library_unlocks FROM authenticated;
GRANT SELECT ON public.ai_usage_logs, public.audit_logs, public.affiliate_clicks, public.referrals, public.library_unlocks TO authenticated;

-- ------------------------------------------------------------------ Profils
CREATE POLICY profile_select_own ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id OR public.is_admin());
CREATE POLICY profile_update_own ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------ Données personnelles (propriétaire strict)
CREATE POLICY user_own_consents ON public.user_consents FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_own_consent_events ON public.user_consent_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY user_own_calm_days ON public.calm_days FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_own_habits ON public.habits FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_own_habit_logs ON public.habit_logs FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_own_work ON public.work_schedules FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_own_media_progress ON public.user_media_progress FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_own_lesson_progress ON public.user_lesson_progress FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Données Art. 9 : lecture et suppression toujours possibles par le propriétaire ; écriture seulement avec le consentement accordé.
CREATE POLICY prayers_select_own ON public.prayers_gratitude FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY prayers_delete_own ON public.prayers_gratitude FOR DELETE TO authenticated USING (auth.uid() = user_id);
-- Sauvegarde cloud des prières : Believe Pro + consentement « réflexions spirituelles » (contenu chiffré, voir CHECK).
CREATE POLICY prayers_insert_pro ON public.prayers_gratitude FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND public.has_pro_access() AND public.has_consent('spiritual_prayers'));
CREATE POLICY prayers_update_pro ON public.prayers_gratitude FOR UPDATE TO authenticated
    USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.has_pro_access() AND public.has_consent('spiritual_prayers'));

CREATE POLICY steps_select_own ON public.steps_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY steps_delete_own ON public.steps_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY steps_insert_consent ON public.steps_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.has_consent('health_sport'));
CREATE POLICY steps_update_consent ON public.steps_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.has_consent('health_sport'));

CREATE POLICY health_select_own ON public.health_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY health_delete_own ON public.health_profiles FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY health_insert_consent ON public.health_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.has_consent('health_sport'));
CREATE POLICY health_update_consent ON public.health_profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.has_consent('health_sport'));

CREATE POLICY workouts_select_own ON public.workout_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY workouts_delete_own ON public.workout_sessions FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY workouts_insert_consent ON public.workout_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.has_consent('health_sport'));
CREATE POLICY workouts_update_consent ON public.workout_sessions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.has_consent('health_sport'));

-- ------------------------------------------------------------------ Contenus éditoriaux : lecture authentifiée, contenu premium réservé à Pro, écriture admin
CREATE POLICY read_recipes ON public.recipes FOR SELECT TO authenticated USING (NOT is_premium OR public.has_pro_access() OR public.is_admin());
CREATE POLICY read_library ON public.library_books FOR SELECT TO authenticated USING (
    NOT is_premium OR public.has_pro_access() OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.library_unlocks u WHERE u.user_id = auth.uid() AND u.book_id = library_books.id)
);
CREATE POLICY read_library_unlocks ON public.library_unlocks FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY read_elegance ON public.elegance_lessons FOR SELECT TO authenticated USING (NOT is_premium OR public.has_pro_access() OR public.is_admin());
CREATE POLICY read_lang_lessons ON public.language_lessons FOR SELECT TO authenticated USING (NOT is_premium OR public.has_pro_access() OR public.is_admin());
CREATE POLICY read_vocab ON public.vocabulary_words FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.language_lessons l WHERE l.id = vocabulary_words.lesson_id)
);
CREATE POLICY read_inspiration ON public.inspiration_media FOR SELECT TO authenticated USING (NOT is_premium OR public.has_pro_access() OR public.is_admin());
CREATE POLICY read_shopping ON public.shopping_items FOR SELECT TO authenticated USING (is_active OR public.is_admin());

-- Back-Office V1 : écriture admin (politique de la section Phase 1 / 5 du cahier des charges, généralisée aux contenus).
CREATE POLICY admin_full_access ON public.shopping_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY admin_write_recipes ON public.recipes FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY admin_write_library ON public.library_books FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY admin_write_elegance ON public.elegance_lessons FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY admin_write_lang ON public.language_lessons FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY admin_write_vocab ON public.vocabulary_words FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY admin_write_inspiration ON public.inspiration_media FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------ Social & communauté
CREATE POLICY manage_stories ON public.stories FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY delete_own_stories ON public.stories FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY update_own_stories ON public.stories FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY view_stories ON public.stories FOR SELECT TO authenticated USING (
    auth.uid() = user_id
    OR public.is_admin()
    OR (
        expires_at > NOW() AND NOT is_hidden_by_moderation AND EXISTS (
            SELECT 1 FROM public.friendships f
            WHERE f.status = 'accepted' AND f.can_view_stories
              AND ((f.requester_id = auth.uid() AND f.addressee_id = stories.user_id)
                OR (f.addressee_id = auth.uid() AND f.requester_id = stories.user_id))
        )
    )
);

CREATE POLICY manage_friendships ON public.friendships FOR ALL TO authenticated
    USING (auth.uid() = requester_id OR auth.uid() = addressee_id)
    WITH CHECK (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- Conversations : création via la fonction serveur (Lot 5) ; lecture par les membres.
CREATE POLICY view_conversations ON public.conversations FOR SELECT TO authenticated USING (public.is_conversation_member(id) OR public.is_admin());
CREATE POLICY view_conversation_members ON public.conversation_members FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id));
CREATE POLICY leave_conversation ON public.conversation_members FOR DELETE TO authenticated USING (auth.uid() = user_id);
REVOKE INSERT, UPDATE ON public.conversations, public.conversation_members FROM authenticated;

CREATE POLICY manage_messages ON public.messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id AND public.is_conversation_member(conversation_id));
CREATE POLICY view_messages ON public.messages FOR SELECT TO authenticated USING (
    (public.is_conversation_member(conversation_id) AND (NOT is_hidden_by_moderation OR sender_id = auth.uid())) OR public.is_admin()
);
CREATE POLICY soft_delete_own_messages ON public.messages FOR UPDATE TO authenticated USING (auth.uid() = sender_id) WITH CHECK (auth.uid() = sender_id);
REVOKE DELETE ON public.messages FROM authenticated;

-- Modération DSA : signalement par tout utilisateur, lecture de ses propres signalements, traitement par les admins.
CREATE POLICY insert_reports ON public.moderation_reports FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id AND status = 'pending' AND reviewed_by IS NULL);
CREATE POLICY read_own_reports ON public.moderation_reports FOR SELECT TO authenticated USING (auth.uid() = reporter_id OR public.is_admin());
CREATE POLICY admin_review_reports ON public.moderation_reports FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
REVOKE DELETE ON public.moderation_reports FROM authenticated;

-- Défis : visibles par leur créateur et leurs participants.
CREATE POLICY read_challenges ON public.challenges FOR SELECT TO authenticated USING (
    created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.challenge_participants p WHERE p.challenge_id = challenges.id AND p.user_id = auth.uid())
);
CREATE POLICY create_challenges ON public.challenges FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY delete_own_challenges ON public.challenges FOR DELETE TO authenticated USING (created_by = auth.uid());
CREATE POLICY manage_challenge_participants ON public.challenge_participants FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------ Parrainage, affiliation, journaux
CREATE POLICY read_own_referrals ON public.referrals FOR SELECT TO authenticated USING (auth.uid() = referrer_id OR auth.uid() = referred_id);
CREATE POLICY admin_read_affiliate_clicks ON public.affiliate_clicks FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY admin_read_ai_logs ON public.ai_usage_logs FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY admin_read_audit ON public.audit_logs FOR SELECT TO authenticated USING (public.is_admin());

-- Accès strictement réservé au Service Role (le rôle service_role contourne déjà RLS ; ces politiques documentent l'intention).
CREATE POLICY service_only_ai_logs ON public.ai_usage_logs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY service_only_webhooks ON public.stripe_webhook_events FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY service_only_audit ON public.audit_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ------------------------------------------------------------------ Contrôle final : la migration échoue si une table publique n'a pas RLS
DO $$
DECLARE
    missing TEXT;
BEGIN
    SELECT string_agg(c.relname, ', ') INTO missing
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity;
    IF missing IS NOT NULL THEN
        RAISE EXCEPTION 'RLS manquante sur : %', missing;
    END IF;
END;
$$;
