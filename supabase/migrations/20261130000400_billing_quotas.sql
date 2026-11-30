-- =====================================================================================
-- Believe — Lot 2 (Phase 1B) : abonnements unifiés (Stripe Web + RevenueCat iOS/Android) et quotas d'usage.
-- Principe : chaque achat (quelle que soit la boutique) est une ligne de public.subscriptions ;
-- profiles.subscription_tier n'est jamais écrit directement par les webhooks mais recalculé par refresh_subscription_tier().
-- Ainsi un abonnement iOS débloque le Web et inversement, et l'expiration de l'un ne coupe pas l'autre.
-- =====================================================================================

CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('stripe', 'revenuecat')),
    -- Stripe : identifiant d'abonnement (sub_…) ; RevenueCat : identifiant de transaction d'origine (ou produit + boutique).
    external_id TEXT NOT NULL CHECK (char_length(external_id) BETWEEN 1 AND 200),
    product_id TEXT CHECK (product_id IS NULL OR char_length(product_id) <= 200),
    store TEXT CHECK (store IS NULL OR store IN ('stripe', 'app_store', 'play_store', 'mac_app_store', 'amazon', 'promotional', 'rc_billing')),
    status TEXT NOT NULL CHECK (status IN ('active', 'trialing', 'past_due', 'canceled', 'expired', 'paused', 'incomplete')),
    current_period_end TIMESTAMPTZ,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
    environment TEXT NOT NULL DEFAULT 'production' CHECK (environment IN ('production', 'sandbox')),
    -- Horodatage de l'événement source : un webhook plus ancien, reçu en retard, n'écrase jamais un état plus récent.
    source_event_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, external_id)
);
CREATE INDEX idx_subscriptions_user ON public.subscriptions(user_id, status);
CREATE TRIGGER trg_subscriptions_touch BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.subscriptions FROM anon, authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
CREATE POLICY read_own_subscriptions ON public.subscriptions FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_admin());

-- Recalcule le niveau d'accès à partir de TOUS les abonnements de l'utilisateur. « founder » est un statut accordé à la main : jamais rétrogradé ici.
-- past_due reste actif (Stripe relance le paiement pendant quelques jours : pas de coupure brutale pendant la relance).
CREATE OR REPLACE FUNCTION public.refresh_subscription_tier(p_user UUID)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    best RECORD;
    cur TEXT;
BEGIN
    SELECT subscription_tier INTO cur FROM public.profiles WHERE id = p_user FOR UPDATE;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;
    SELECT s.provider, s.current_period_end INTO best
    FROM public.subscriptions s
    WHERE s.user_id = p_user
      AND s.status IN ('active', 'trialing', 'past_due')
      AND (s.current_period_end IS NULL OR s.current_period_end > NOW())
    ORDER BY s.current_period_end DESC NULLS FIRST
    LIMIT 1;
    IF cur = 'founder' THEN
        RETURN cur;
    END IF;
    IF best.provider IS NOT NULL THEN
        UPDATE public.profiles SET subscription_tier = 'pro', subscription_source = best.provider, subscription_expires_at = best.current_period_end WHERE id = p_user;
        RETURN 'pro';
    END IF;
    UPDATE public.profiles SET subscription_tier = 'free', subscription_source = NULL, subscription_expires_at = NULL WHERE id = p_user;
    RETURN 'free';
END;
$$;

-- Réservation atomique d'une unité de quota (IA, scanner…) : verrou par utilisateur et fonctionnalité, comptage du jour (heure de Paris)
-- et de la dernière minute (anti-rafale), puis journalisation dans ai_usage_logs. Renvoie l'identifiant de la ligne pour y reporter les jetons consommés.
CREATE OR REPLACE FUNCTION public.consume_quota(p_user UUID, p_feature TEXT, p_daily_limit INT, p_burst_limit INT DEFAULT 10)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    day_start TIMESTAMPTZ := (date_trunc('day', NOW() AT TIME ZONE 'Europe/Paris')) AT TIME ZONE 'Europe/Paris';
    used_today INT;
    used_minute INT;
    new_id UUID;
BEGIN
    IF p_feature !~ '^[a-z_]{2,40}$' THEN
        RAISE EXCEPTION 'Fonctionnalité invalide.' USING ERRCODE = '22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_feature, 0));
    SELECT count(*) FILTER (WHERE created_at >= day_start), count(*) FILTER (WHERE created_at >= NOW() - INTERVAL '1 minute')
      INTO used_today, used_minute
      FROM public.ai_usage_logs
     WHERE user_id = p_user AND feature = p_feature AND created_at >= LEAST(day_start, NOW() - INTERVAL '1 minute');
    IF p_burst_limit > 0 AND used_minute >= p_burst_limit THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'burst', 'used', used_today, 'remaining', GREATEST(p_daily_limit - used_today, 0));
    END IF;
    IF p_daily_limit > 0 AND used_today >= p_daily_limit THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'daily', 'used', used_today, 'remaining', 0);
    END IF;
    INSERT INTO public.ai_usage_logs (user_id, feature, tokens_used) VALUES (p_user, p_feature, 0) RETURNING id INTO new_id;
    RETURN jsonb_build_object('allowed', true, 'reason', null, 'used', used_today + 1,
                              'remaining', CASE WHEN p_daily_limit > 0 THEN p_daily_limit - used_today - 1 ELSE NULL END, 'log_id', new_id);
END;
$$;

-- Ces fonctions ne sont appelables que par le serveur (Edge Functions, clé service_role).
REVOKE ALL ON FUNCTION public.refresh_subscription_tier(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_quota(UUID, TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_subscription_tier(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_quota(UUID, TEXT, INT, INT) TO service_role;

-- Contrôle final (même règle que la migration 0200) : aucune table publique sans RLS.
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
