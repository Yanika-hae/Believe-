-- =====================================================================================
-- Believe — Lot 3 : Back-Office V1.
-- * Statut accordé à la main par un administrateur : une ligne d'abonnement « admin » (même calcul que les achats, jamais écrasée par un webhook).
-- * Métriques (utilisateurs, actifs du jour, volume d'analyses) : fonction lisible uniquement par un administrateur, sans aucun contenu personnel.
-- =====================================================================================

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_provider_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_provider_check CHECK (provider IN ('stripe', 'revenuecat', 'admin'));
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_subscription_source_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_subscription_source_check CHECK (subscription_source IS NULL OR subscription_source IN ('stripe', 'revenuecat', 'admin'));

-- Activité du jour : au moins une action enregistrée (habitude cochée, pas, prière, planning, analyse). Aucun traceur : on compte des lignes déjà existantes.
CREATE OR REPLACE FUNCTION public.admin_metrics()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    day_start TIMESTAMPTZ := (date_trunc('day', NOW() AT TIME ZONE 'Europe/Paris')) AT TIME ZONE 'Europe/Paris';
    out JSONB;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Réservé aux administrateurs.' USING ERRCODE = '42501';
    END IF;
    WITH active AS (
        SELECT user_id FROM public.habit_logs WHERE created_at >= day_start
        UNION SELECT user_id FROM public.steps_logs WHERE updated_at >= day_start
        UNION SELECT user_id FROM public.prayers_gratitude WHERE updated_at >= day_start
        UNION SELECT user_id FROM public.work_schedules WHERE updated_at >= day_start
        UNION SELECT user_id FROM public.ai_usage_logs WHERE created_at >= day_start AND user_id IS NOT NULL
    )
    SELECT jsonb_build_object(
        'users_total', (SELECT count(*) FROM public.profiles),
        'users_suspended', (SELECT count(*) FROM public.profiles WHERE is_suspended),
        'pro_total', (SELECT count(*) FROM public.profiles WHERE subscription_tier IN ('pro', 'founder')),
        'dau', (SELECT count(*) FROM active),
        'ai_today', (SELECT count(*) FROM public.ai_usage_logs WHERE feature = 'ai_consult' AND created_at >= day_start),
        'scans_today', (SELECT count(*) FROM public.ai_usage_logs WHERE feature = 'scanner' AND created_at >= day_start),
        'ai_30d', (SELECT count(*) FROM public.ai_usage_logs WHERE created_at >= NOW() - INTERVAL '30 days'),
        'tokens_30d', (SELECT COALESCE(sum(tokens_used), 0) FROM public.ai_usage_logs WHERE created_at >= NOW() - INTERVAL '30 days'),
        'affiliate_30d', (SELECT COALESCE(jsonb_object_agg(merchant_name, n), '{}'::jsonb) FROM (SELECT merchant_name, count(*) AS n FROM public.affiliate_clicks WHERE clicked_at >= NOW() - INTERVAL '30 days' GROUP BY merchant_name) m),
        'generated_at', NOW()
    ) INTO out;
    RETURN out;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_metrics() TO authenticated;
