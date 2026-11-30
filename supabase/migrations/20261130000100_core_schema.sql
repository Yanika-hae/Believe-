-- =====================================================================================
-- Believe — Lot 1 (Phase 1A) — 1/3 : schéma, contraintes, index, fonctions et triggers.
-- Schéma propre : les anciennes tables (comptes de test) ne sont pas reprises.
-- Conventions :
--   * toute table personnelle a `user_id NOT NULL DEFAULT auth.uid()` (une ligne sans propriétaire serait orpheline et illisible) ;
--   * les identifiants créés hors ligne par le client sont des UUID (v5 déterministes pour les données migrées du stockage local) ;
--   * les colonnes sensibles des profils ne sont modifiables que par le serveur (service_role), voir prevent_sensitive_profile_update().
-- =====================================================================================

-- ------------------------------------------------------------------ Profils
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    -- Nullable : un compte Apple ou un fournisseur sans e-mail ne doit pas empêcher la création du profil.
    email TEXT UNIQUE,
    full_name TEXT CHECK (full_name IS NULL OR char_length(full_name) <= 120),
    avatar_path TEXT CHECK (avatar_path IS NULL OR char_length(avatar_path) <= 300),
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    language TEXT NOT NULL DEFAULT 'fr' CHECK (language IN ('fr', 'en')),
    goal TEXT CHECK (goal IS NULL OR goal IN ('elegance', 'discipline', 'sport', 'spiritualite')),
    subscription_tier TEXT NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro', 'founder')),
    subscription_source TEXT CHECK (subscription_source IS NULL OR subscription_source IN ('stripe', 'revenuecat', 'admin')),
    subscription_expires_at TIMESTAMPTZ,
    stripe_customer_id TEXT UNIQUE,
    -- Parrainage (14 jours Pro) : accès Pro tant que la date n'est pas dépassée.
    pro_trial_ends_at TIMESTAMPTZ,
    referral_code TEXT UNIQUE CHECK (referral_code IS NULL OR referral_code ~ '^[A-Z0-9]{6,12}$'),
    is_suspended BOOLEAN NOT NULL DEFAULT false,
    is_migrated BOOLEAN NOT NULL DEFAULT false,
    migrated_at TIMESTAMPTZ,
    body_hair_profile_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(body_hair_profile_json) = 'object'),
    permissions_json JSONB NOT NULL DEFAULT '{"camera": false, "notifications": false, "health": false}'::jsonb CHECK (jsonb_typeof(permissions_json) = 'object'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------ Consentements RGPD Art. 9 (état courant + journal horodaté immuable)
CREATE TABLE public.user_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    consent_type TEXT NOT NULL CHECK (consent_type IN ('health_sport', 'body_hair', 'spiritual_prayers')),
    granted BOOLEAN NOT NULL DEFAULT false,
    version TEXT NOT NULL DEFAULT '1.0' CHECK (char_length(version) <= 20),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, consent_type)
);

-- Preuve : chaque octroi ou retrait est ajouté ici (jamais modifié ni supprimé par le client).
CREATE TABLE public.user_consent_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    consent_type TEXT NOT NULL CHECK (consent_type IN ('health_sport', 'body_hair', 'spiritual_prayers')),
    granted BOOLEAN NOT NULL,
    version TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------ Profil santé (données Art. 9, séparées du profil public)
CREATE TABLE public.health_profiles (
    user_id UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    sex TEXT CHECK (sex IS NULL OR sex IN ('F', 'M')),
    age INT CHECK (age IS NULL OR age BETWEEN 10 AND 120),
    height_cm NUMERIC(5, 1) CHECK (height_cm IS NULL OR height_cm BETWEEN 80 AND 250),
    weight_kg NUMERIC(5, 1) CHECK (weight_kg IS NULL OR weight_kg BETWEEN 25 AND 350),
    start_weight_kg NUMERIC(5, 1) CHECK (start_weight_kg IS NULL OR start_weight_kg BETWEEN 25 AND 350),
    target_weight_kg NUMERIC(5, 1) CHECK (target_weight_kg IS NULL OR target_weight_kg BETWEEN 25 AND 350),
    level TEXT CHECK (level IS NULL OR level IN ('S', 'I', 'A')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------ Mode Journée Calme
CREATE TABLE public.calm_days (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    calm_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, calm_date)
);

-- ------------------------------------------------------------------ Habitudes
CREATE TABLE public.habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    category TEXT CHECK (category IS NULL OR char_length(category) <= 40),
    role_key TEXT CHECK (role_key IS NULL OR role_key IN ('sport', 'pas', 'sante', 'apprendre', 'priere', 'cours', 'livre', 'creatif')),
    is_custom BOOLEAN NOT NULL DEFAULT false,
    frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekdays', 'weekly')),
    reminder_times TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(reminder_times) <= 3),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.habit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- user_id redondant mais vérifié par trigger : RLS simple et rapide (pas de jointure par ligne).
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
    completed_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'skipped', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (habit_id, completed_date)
);

-- ------------------------------------------------------------------ Prières & Gratitude
-- Le contenu est TOUJOURS chiffré côté client (enveloppe « BLV1. ») : le serveur ne peut pas lire une prière.
CREATE TABLE public.prayers_gratitude (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('prayer', 'gratitude')),
    content TEXT NOT NULL CHECK (content LIKE 'BLV1.%' AND char_length(content) <= 20000),
    category TEXT NOT NULL DEFAULT 'general' CHECK (char_length(category) <= 40),
    is_hidden BOOLEAN NOT NULL DEFAULT false,
    answered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------ Podomètre
CREATE TABLE public.steps_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    step_count INT NOT NULL DEFAULT 0 CHECK (step_count BETWEEN 0 AND 200000),
    source TEXT NOT NULL DEFAULT 'auto' CHECK (source IN ('manual', 'auto')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, date)
);

-- ------------------------------------------------------------------ Planning Pro
CREATE TABLE public.work_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    category TEXT NOT NULL DEFAULT 'work' CHECK (char_length(category) <= 40),
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 4000),
    is_done BOOLEAN NOT NULL DEFAULT false,
    priority SMALLINT CHECK (priority IS NULL OR priority BETWEEN 1 AND 4),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_time >= start_time)
);

-- ------------------------------------------------------------------ Contenus éditoriaux (lecture authentifiée, écriture admin)
CREATE TABLE public.recipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    image_url TEXT NOT NULL,
    prep_time_min INT NOT NULL DEFAULT 15 CHECK (prep_time_min BETWEEN 0 AND 1440),
    ingredients_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    nutrition_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    linked_shopping_item_ids UUID[] NOT NULL DEFAULT '{}',
    is_premium BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.library_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    summary TEXT NOT NULL,
    key_points_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    takeaways_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    debate_topics_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    current_events_link TEXT,
    is_premium BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Offre gratuite : 1 fiche premium débloquée par mois (insertion contrôlée par unlock_library_book()).
CREATE TABLE public.library_unlocks (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    book_id UUID NOT NULL REFERENCES public.library_books(id) ON DELETE CASCADE,
    unlock_month DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, book_id),
    UNIQUE (user_id, unlock_month)
);

CREATE TABLE public.elegance_lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL CHECK (category IN ('bienseance', 'art_table', 'vestimentaire', 'soin_corps')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    daily_order INT NOT NULL,
    is_premium BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE public.language_lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    language_code TEXT NOT NULL CHECK (language_code ~ '^[a-z]{2}$'),
    cefr_level TEXT NOT NULL CHECK (cefr_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    title TEXT NOT NULL,
    content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    audio_url TEXT,
    is_premium BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.vocabulary_words (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id UUID NOT NULL REFERENCES public.language_lessons(id) ON DELETE CASCADE,
    term TEXT NOT NULL,
    translation TEXT NOT NULL,
    phonetic TEXT,
    audio_example_url TEXT,
    context_sentence TEXT
);

CREATE TABLE public.inspiration_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL CHECK (type IN ('louange', 'danse', 'podcast', 'elan')),
    title TEXT NOT NULL,
    author TEXT,
    audio_or_video_url TEXT NOT NULL,
    duration_seconds INT NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    is_premium BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.user_media_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.inspiration_media(id) ON DELETE CASCADE,
    last_position_seconds INT NOT NULL DEFAULT 0 CHECK (last_position_seconds >= 0),
    is_completed BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, media_id)
);

-- ------------------------------------------------------------------ Shopping & affiliation
CREATE TABLE public.shopping_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    space TEXT NOT NULL CHECK (space IN ('courses', 'elegance')),
    title TEXT NOT NULL,
    season TEXT CHECK (season IN ('printemps', 'ete', 'automne', 'hiver', 'intemporel')),
    price_tier TEXT CHECK (price_tier IN ('accessible', 'moyen', 'luxe')),
    price_estimate NUMERIC(10, 2) CHECK (price_estimate IS NULL OR price_estimate >= 0),
    composition TEXT,
    image_url TEXT NOT NULL,
    affiliate_url TEXT NOT NULL CHECK (affiliate_url LIKE 'https://%'),
    merchant_name TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Une tenue (espace Élégance) indique obligatoirement sa composition textile.
    CHECK (space <> 'elegance' OR (composition IS NOT NULL AND char_length(composition) > 0))
);

CREATE TABLE public.affiliate_clicks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    shopping_item_id UUID REFERENCES public.shopping_items(id) ON DELETE CASCADE,
    merchant_name TEXT NOT NULL,
    clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------ Social
CREATE TABLE public.friendships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    addressee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
    -- Auteur du blocage (seul lui peut le lever).
    blocked_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    can_view_stories BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (requester_id, addressee_id),
    CHECK (requester_id <> addressee_id)
);
-- Une seule relation par paire, quel que soit le sens.
CREATE UNIQUE INDEX uq_friendships_pair ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

CREATE TABLE public.stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    -- Chemin dans le bucket privé stories-media : « <user_id>/<fichier> ».
    media_url TEXT NOT NULL CHECK (char_length(media_url) <= 300),
    media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
    visibility TEXT NOT NULL DEFAULT 'friends' CHECK (visibility IN ('friends', 'custom')),
    is_hidden_by_moderation BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    CHECK (expires_at <= created_at + INTERVAL '24 hours')
);

CREATE TABLE public.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    is_group BOOLEAN NOT NULL DEFAULT false,
    name TEXT CHECK (name IS NULL OR char_length(name) <= 80),
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.conversation_members (
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
    is_hidden_by_moderation BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE TABLE public.challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL CHECK (type IN ('streak_7d', 'quiz_5q')),
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.challenge_participants (
    challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    score INT NOT NULL DEFAULT 0 CHECK (score >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (challenge_id, user_id)
);

CREATE TABLE public.moderation_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('story', 'message', 'user')),
    target_id UUID NOT NULL,
    reason TEXT NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'action_taken', 'dismissed')),
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);

-- ------------------------------------------------------------------ Coaching, progression, parrainage
CREATE TABLE public.workout_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    workout_type TEXT NOT NULL CHECK (char_length(workout_type) BETWEEN 1 AND 60),
    metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    voice_or_notes TEXT CHECK (voice_or_notes IS NULL OR char_length(voice_or_notes) <= 4000),
    ai_feedback TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.user_lesson_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    lesson_type TEXT NOT NULL CHECK (lesson_type IN ('elegance', 'language', 'vocabulary')),
    lesson_id UUID NOT NULL,
    language_code TEXT,
    cefr_level TEXT CHECK (cefr_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
    completed_at TIMESTAMPTZ,
    next_unlock_at TIMESTAMPTZ,
    UNIQUE (user_id, lesson_type, lesson_id)
);

CREATE TABLE public.referrals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    referred_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    reward_days INT NOT NULL DEFAULT 14 CHECK (reward_days BETWEEN 1 AND 90),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'rewarded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (referrer_id <> referred_id)
);

-- ------------------------------------------------------------------ Tables système (service_role uniquement)
CREATE TABLE public.ai_usage_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    feature TEXT NOT NULL,
    model TEXT,
    tokens_used INT NOT NULL DEFAULT 0 CHECK (tokens_used >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.stripe_webhook_events (
    event_id TEXT PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('stripe', 'revenuecat')),
    event_type TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id UUID,
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------ Index
CREATE INDEX idx_habits_user ON public.habits(user_id) WHERE is_active = true;
CREATE INDEX idx_habit_logs_user_date ON public.habit_logs(user_id, completed_date);
CREATE INDEX idx_habit_logs_date ON public.habit_logs(completed_date);
CREATE INDEX idx_prayers_user ON public.prayers_gratitude(user_id, created_at DESC);
CREATE INDEX idx_work_user_start ON public.work_schedules(user_id, start_time);
-- Index standard (un prédicat avec NOW() est refusé par PostgreSQL : il doit être immuable).
CREATE INDEX idx_stories_expires ON public.stories(expires_at);
CREATE INDEX idx_stories_user ON public.stories(user_id, created_at DESC);
CREATE INDEX idx_messages_conv_created ON public.messages(conversation_id, created_at DESC);
CREATE INDEX idx_conversation_members_user ON public.conversation_members(user_id);
CREATE INDEX idx_friendships_users ON public.friendships(requester_id, addressee_id, status);
CREATE INDEX idx_friendships_addressee ON public.friendships(addressee_id, status);
CREATE INDEX idx_ai_usage_user_date ON public.ai_usage_logs(user_id, created_at);
CREATE INDEX idx_affiliate_clicks_merchant ON public.affiliate_clicks(merchant_name, clicked_at);
CREATE INDEX idx_moderation_status ON public.moderation_reports(status, created_at);
CREATE INDEX idx_consent_events_user ON public.user_consent_events(user_id, created_at);

-- =====================================================================================
-- Fonctions d'aide (SECURITY DEFINER, search_path figé : pas de récursion RLS sur profiles)
-- =====================================================================================

-- Vrai si l'appel vient du serveur (Edge Function avec la clé service_role) ou d'une session SQL d'administration.
CREATE OR REPLACE FUNCTION public.is_server_context()
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT COALESCE(auth.role(), '') NOT IN ('authenticated', 'anon');
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND NOT p.is_suspended);
$$;

-- Règle unique d'accès Pro (abonnement, fondateur ou essai de parrainage en cours).
CREATE OR REPLACE FUNCTION public.has_pro_access(p_user UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = p_user AND NOT p.is_suspended
          AND (
                (p.subscription_tier IN ('pro', 'founder') AND (p.subscription_expires_at IS NULL OR p.subscription_expires_at > NOW()))
             OR (p.pro_trial_ends_at IS NOT NULL AND p.pro_trial_ends_at > NOW())
          )
    );
$$;

CREATE OR REPLACE FUNCTION public.has_consent(p_type TEXT, p_user UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (SELECT 1 FROM public.user_consents c WHERE c.user_id = p_user AND c.consent_type = p_type AND c.granted);
$$;

-- Amis acceptés (dans les deux sens), sans blocage.
CREATE OR REPLACE FUNCTION public.are_friends(a UUID, b UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.friendships f
        WHERE f.status = 'accepted'
          AND ((f.requester_id = a AND f.addressee_id = b) OR (f.requester_id = b AND f.addressee_id = a))
    );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conv UUID, p_user UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id = p_conv AND m.user_id = p_user);
$$;

-- =====================================================================================
-- Triggers
-- =====================================================================================

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_health_profiles_touch BEFORE UPDATE ON public.health_profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_habits_touch BEFORE UPDATE ON public.habits FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_prayers_touch BEFORE UPDATE ON public.prayers_gratitude FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_steps_touch BEFORE UPDATE ON public.steps_logs FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_work_touch BEFORE UPDATE ON public.work_schedules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_friendships_touch BEFORE UPDATE ON public.friendships FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Anti-élévation de privilèges : un client (rôle authenticated ou anon) ne modifie jamais les colonnes gérées par le serveur.
CREATE OR REPLACE FUNCTION public.prevent_sensitive_profile_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF public.is_server_context() THEN
        RETURN NEW;
    END IF;
    IF NEW.id IS DISTINCT FROM OLD.id THEN
        RAISE EXCEPTION 'Interdit: l''identifiant du profil est immuable.' USING ERRCODE = '42501';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        RAISE EXCEPTION 'Interdit: la modification de la colonne role est réservée à la gestion serveur.' USING ERRCODE = '42501';
    END IF;
    IF NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier
       OR NEW.subscription_source IS DISTINCT FROM OLD.subscription_source
       OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at THEN
        RAISE EXCEPTION 'Interdit: la modification de subscription_tier passe par le service de paiement.' USING ERRCODE = '42501';
    END IF;
    IF NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id THEN
        RAISE EXCEPTION 'Interdit: stripe_customer_id est géré de manière sécurisée par le serveur.' USING ERRCODE = '42501';
    END IF;
    IF NEW.pro_trial_ends_at IS DISTINCT FROM OLD.pro_trial_ends_at THEN
        RAISE EXCEPTION 'Interdit: pro_trial_ends_at est attribué par le serveur (parrainage).' USING ERRCODE = '42501';
    END IF;
    IF NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.referral_code IS DISTINCT FROM OLD.referral_code
       OR NEW.is_migrated IS DISTINCT FROM OLD.is_migrated
       OR NEW.migrated_at IS DISTINCT FROM OLD.migrated_at
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'Interdit: colonne gérée par le serveur.' USING ERRCODE = '42501';
    END IF;
    -- Profil corps/cheveux (Art. 9) : uniquement avec le consentement body_hair accordé.
    IF NEW.body_hair_profile_json IS DISTINCT FROM OLD.body_hair_profile_json
       AND NEW.body_hair_profile_json <> '{}'::jsonb
       AND NOT public.has_consent('body_hair', OLD.id) THEN
        RAISE EXCEPTION 'Consentement requis: profil corps et cheveux.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER check_profile_sensitive_update
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.prevent_sensitive_profile_update();

-- Retrait du consentement corps/cheveux : les données facultatives correspondantes sont effacées.
-- Journal horodaté de chaque octroi ou retrait.
CREATE OR REPLACE FUNCTION public.on_consent_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'Interdit: le propriétaire d''un consentement est immuable.' USING ERRCODE = '42501';
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_consent_change BEFORE INSERT OR UPDATE ON public.user_consents FOR EACH ROW EXECUTE FUNCTION public.on_consent_change();

-- Journal en AFTER : un INSERT … ON CONFLICT DO UPDATE déclenche le BEFORE INSERT même sans insertion réelle ;
-- les triggers AFTER ne voient que les opérations effectivement réalisées (aucun événement fantôme).
CREATE OR REPLACE FUNCTION public.log_consent_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF TG_OP = 'INSERT' OR NEW.granted IS DISTINCT FROM OLD.granted OR NEW.version IS DISTINCT FROM OLD.version THEN
        INSERT INTO public.user_consent_events (user_id, consent_type, granted, version) VALUES (NEW.user_id, NEW.consent_type, NEW.granted, NEW.version);
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_consent_log AFTER INSERT OR UPDATE ON public.user_consents FOR EACH ROW EXECUTE FUNCTION public.log_consent_event();

CREATE OR REPLACE FUNCTION public.after_consent_revoked()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NOT NEW.granted AND NEW.consent_type = 'body_hair' THEN
        UPDATE public.profiles SET body_hair_profile_json = '{}'::jsonb WHERE id = NEW.user_id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_consent_revoked AFTER UPDATE OF granted ON public.user_consents FOR EACH ROW WHEN (OLD.granted AND NOT NEW.granted) EXECUTE FUNCTION public.after_consent_revoked();

-- Cohérence habit_logs.user_id = propriétaire de l'habitude.
CREATE OR REPLACE FUNCTION public.check_habit_log_owner()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.habits h WHERE h.id = NEW.habit_id AND h.user_id = NEW.user_id) THEN
        RAISE EXCEPTION 'Habitude introuvable pour cet utilisateur.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_habit_log_owner BEFORE INSERT OR UPDATE ON public.habit_logs FOR EACH ROW EXECUTE FUNCTION public.check_habit_log_owner();

-- Offre gratuite : 3 habitudes personnalisées actives au plus (les suggestions guidées ne comptent pas).
-- Le serveur (migration des données locales) n'est pas limité : aucune habitude existante n'est jamais perdue.
CREATE OR REPLACE FUNCTION public.enforce_free_habit_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    n INT;
BEGIN
    IF public.is_server_context() OR NOT NEW.is_custom OR NOT NEW.is_active OR public.has_pro_access(NEW.user_id) THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.is_custom AND OLD.is_active THEN
        RETURN NEW;
    END IF;
    SELECT count(*) INTO n FROM public.habits h WHERE h.user_id = NEW.user_id AND h.is_custom AND h.is_active AND h.id <> NEW.id;
    IF n >= 3 THEN
        RAISE EXCEPTION 'LIMIT_FREE_HABITS' USING ERRCODE = 'P0001', HINT = 'Believe Pro : habitudes illimitées.';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_free_habit_limit BEFORE INSERT OR UPDATE OF is_custom, is_active ON public.habits FOR EACH ROW EXECUTE FUNCTION public.enforce_free_habit_limit();

-- Amitiés : une demande commence toujours « pending » ; seul le destinataire l'accepte ; seul l'auteur d'un blocage le lève.
CREATE OR REPLACE FUNCTION public.guard_friendship()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF public.is_server_context() THEN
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

CREATE TRIGGER trg_friendship_guard BEFORE INSERT OR UPDATE ON public.friendships FOR EACH ROW EXECUTE FUNCTION public.guard_friendship();

-- Messages : seul deleted_at est modifiable par l'auteur (suppression douce).
CREATE OR REPLACE FUNCTION public.guard_message_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF public.is_server_context() THEN
        RETURN NEW;
    END IF;
    IF NEW.content IS DISTINCT FROM OLD.content OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
       OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.is_hidden_by_moderation IS DISTINCT FROM OLD.is_hidden_by_moderation THEN
        RAISE EXCEPTION 'Interdit: un message ne peut être que supprimé.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_message_guard BEFORE UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.guard_message_update();

-- Stories : le média appartient au dossier de l'auteur ; la modération n'est pas pilotable par le client.
CREATE OR REPLACE FUNCTION public.guard_story()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF public.is_server_context() THEN
        RETURN NEW;
    END IF;
    IF split_part(NEW.media_url, '/', 1) <> NEW.user_id::text THEN
        RAISE EXCEPTION 'Interdit: média hors du dossier de l''auteur.' USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'INSERT' THEN
        NEW.is_hidden_by_moderation := false;
        NEW.created_at := NOW();
        NEW.expires_at := NOW() + INTERVAL '24 hours';
    ELSIF NEW.is_hidden_by_moderation IS DISTINCT FROM OLD.is_hidden_by_moderation OR NEW.expires_at > OLD.expires_at THEN
        RAISE EXCEPTION 'Interdit: colonne gérée par le serveur.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_story_guard BEFORE INSERT OR UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.guard_story();

-- Création automatique du profil à l'inscription (Google / Apple). Aucun INSERT client sur profiles.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    meta JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
    lang TEXT := CASE WHEN meta->>'locale' ILIKE 'en%' THEN 'en' ELSE 'fr' END;
    nm TEXT := left(COALESCE(meta->>'full_name', meta->>'name'), 120);
BEGIN
    INSERT INTO public.profiles (id, email, full_name, language, referral_code)
    VALUES (NEW.id, NEW.email, nm, lang, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)))
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_user_email_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    UPDATE public.profiles SET email = NEW.email WHERE id = NEW.id;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_email_changed AFTER UPDATE OF email ON auth.users FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email) EXECUTE FUNCTION public.handle_user_email_change();

-- Offre gratuite Bibliothèque : 1 fiche premium par mois (Pro : sans limite, pas besoin de déblocage).
CREATE OR REPLACE FUNCTION public.unlock_library_book(p_book UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    uid UUID := auth.uid();
BEGIN
    IF uid IS NULL THEN
        RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
    END IF;
    IF public.has_pro_access(uid) THEN
        RETURN true;
    END IF;
    IF EXISTS (SELECT 1 FROM public.library_unlocks u WHERE u.user_id = uid AND u.book_id = p_book) THEN
        RETURN true;
    END IF;
    INSERT INTO public.library_unlocks (user_id, book_id, unlock_month)
    VALUES (uid, p_book, date_trunc('month', NOW())::date)
    ON CONFLICT DO NOTHING;
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.unlock_library_book(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unlock_library_book(UUID) TO authenticated;
