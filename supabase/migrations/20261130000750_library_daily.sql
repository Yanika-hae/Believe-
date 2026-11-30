-- Bibliothèque : offre gratuite = une fiche au choix PAR JOUR (parmi la sélection du jour, tous domaines confondus),
-- gardée ensuite dans « Mes fiches » ; Believe Pro = toutes les fiches, et une fiche pour n'importe quel livre ou auteur
-- (Edge Function library-fiche, réservée à Pro). Idempotente.

-- Déblocage quotidien (jour de Paris) au lieu de mensuel.
ALTER TABLE public.library_unlocks ADD COLUMN IF NOT EXISTS unlock_day DATE;
UPDATE public.library_unlocks SET unlock_day = unlock_month WHERE unlock_day IS NULL;
ALTER TABLE public.library_unlocks ALTER COLUMN unlock_day SET NOT NULL;
ALTER TABLE public.library_unlocks ALTER COLUMN unlock_day SET DEFAULT ((NOW() AT TIME ZONE 'Europe/Paris')::date);
ALTER TABLE public.library_unlocks DROP CONSTRAINT IF EXISTS library_unlocks_user_id_unlock_month_key;
ALTER TABLE public.library_unlocks DROP CONSTRAINT IF EXISTS library_unlocks_user_id_unlock_day_key;
ALTER TABLE public.library_unlocks ADD CONSTRAINT library_unlocks_user_id_unlock_day_key UNIQUE (user_id, unlock_day);
ALTER TABLE public.library_unlocks ALTER COLUMN unlock_month SET DEFAULT (date_trunc('month', NOW())::date);

-- Origine d'une fiche : rédaction Believe, ou fiche créée à la demande d'une abonnée (mise en commun ensuite).
ALTER TABLE public.library_books ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'editorial';
ALTER TABLE public.library_books DROP CONSTRAINT IF EXISTS library_books_origin_check;
ALTER TABLE public.library_books ADD CONSTRAINT library_books_origin_check CHECK (origin IN ('editorial', 'on_demand'));
-- Clé de recherche normalisée (titre + auteur) : une même œuvre n'est créée qu'une fois.
ALTER TABLE public.library_books ADD COLUMN IF NOT EXISTS lookup_key TEXT;
-- Index unique complet (les valeurs NULL restent autorisées en nombre) : utilisable par ON CONFLICT (lookup_key).
CREATE UNIQUE INDEX IF NOT EXISTS library_books_lookup_key_idx ON public.library_books (lookup_key);

CREATE OR REPLACE FUNCTION public.unlock_library_book(p_book UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    uid UUID := auth.uid();
    d DATE := (NOW() AT TIME ZONE 'Europe/Paris')::date;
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
    IF NOT EXISTS (SELECT 1 FROM public.library_books b WHERE b.id = p_book) THEN
        RETURN false;
    END IF;
    INSERT INTO public.library_unlocks (user_id, book_id, unlock_month, unlock_day)
    VALUES (uid, p_book, date_trunc('month', d)::date, d)
    ON CONFLICT DO NOTHING;
    RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.unlock_library_book(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unlock_library_book(UUID) TO authenticated;
