-- Lot 4 — Parrainage : 14 jours de Believe Pro offerts à la marraine ET à la filleule.
-- Une seule fonction, atomique, exécutable uniquement côté serveur (Edge Function referral-claim, identité vérifiée par JWT).
-- Garde-fous : code existant, pas d'auto-parrainage, compte filleule récent (7 jours), une seule fois par filleule
-- (contrainte UNIQUE referred_id), marraine non suspendue, plafond de 10 récompenses par marraine sur 365 jours.
-- Idempotente : relancer le fichier ne modifie rien.

CREATE OR REPLACE FUNCTION public.claim_referral(p_referred UUID, p_code TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    v_code TEXT := upper(btrim(COALESCE(p_code, '')));
    v_referrer UUID;
    v_suspended BOOLEAN;
    v_created TIMESTAMPTZ;
    v_days CONSTANT INT := 14;
BEGIN
    IF v_code !~ '^[A-Z0-9]{6,12}$' THEN RETURN jsonb_build_object('ok', false, 'code', 'invalid_code'); END IF;

    SELECT id, is_suspended INTO v_referrer, v_suspended FROM public.profiles WHERE referral_code = v_code;
    IF v_referrer IS NULL OR v_suspended THEN RETURN jsonb_build_object('ok', false, 'code', 'invalid_code'); END IF;
    IF v_referrer = p_referred THEN RETURN jsonb_build_object('ok', false, 'code', 'self_referral'); END IF;

    -- Verrou sur la filleule : deux appels simultanés ne peuvent pas récompenser deux fois.
    SELECT created_at INTO v_created FROM public.profiles WHERE id = p_referred FOR UPDATE;
    IF v_created IS NULL THEN RETURN jsonb_build_object('ok', false, 'code', 'unknown_user'); END IF;
    IF EXISTS (SELECT 1 FROM public.referrals WHERE referred_id = p_referred) THEN RETURN jsonb_build_object('ok', false, 'code', 'already_referred'); END IF;
    IF v_created < NOW() - INTERVAL '7 days' THEN RETURN jsonb_build_object('ok', false, 'code', 'not_new_account'); END IF;

    PERFORM pg_advisory_xact_lock(hashtext('referral:' || v_referrer::text));
    IF (SELECT count(*) FROM public.referrals WHERE referrer_id = v_referrer AND status = 'rewarded' AND created_at > NOW() - INTERVAL '365 days') >= 10 THEN
        -- La filleule reçoit quand même ses 14 jours ; seule la marraine a atteint son plafond.
        UPDATE public.profiles SET pro_trial_ends_at = GREATEST(COALESCE(pro_trial_ends_at, NOW()), NOW()) + make_interval(days => v_days) WHERE id = p_referred;
        INSERT INTO public.referrals (referrer_id, referred_id, code, reward_days, status) VALUES (v_referrer, p_referred, v_code, v_days, 'pending');
        INSERT INTO public.audit_logs (admin_id, action, target_table, target_id, metadata_json)
        VALUES (NULL, 'referral_capped', 'referrals', p_referred, jsonb_build_object('referrer', v_referrer, 'days', v_days));
        RETURN jsonb_build_object('ok', true, 'days', v_days, 'referrer_rewarded', false);
    END IF;

    UPDATE public.profiles SET pro_trial_ends_at = GREATEST(COALESCE(pro_trial_ends_at, NOW()), NOW()) + make_interval(days => v_days)
    WHERE id IN (p_referred, v_referrer);
    INSERT INTO public.referrals (referrer_id, referred_id, code, reward_days, status) VALUES (v_referrer, p_referred, v_code, v_days, 'rewarded');
    INSERT INTO public.audit_logs (admin_id, action, target_table, target_id, metadata_json)
    VALUES (NULL, 'referral_rewarded', 'referrals', p_referred, jsonb_build_object('referrer', v_referrer, 'days', v_days));
    RETURN jsonb_build_object('ok', true, 'days', v_days, 'referrer_rewarded', true);
EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', false, 'code', 'already_referred');
END;
$$;

REVOKE ALL ON FUNCTION public.claim_referral(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral(UUID, TEXT) TO service_role;
