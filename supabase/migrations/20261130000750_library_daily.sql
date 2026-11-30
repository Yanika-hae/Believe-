-- Bibliothèque : offre gratuite = une fiche par mois, au choix dans tous les domaines, gardée ensuite ;
-- Believe Pro = toutes les fiches, et une fiche pour n'importe quel livre ou auteur (Edge Function library-fiche). Idempotente.

-- Origine d'une fiche : rédaction Believe, ou fiche créée à la demande d'une abonnée (mise en commun ensuite).
ALTER TABLE public.library_books ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'editorial';
ALTER TABLE public.library_books DROP CONSTRAINT IF EXISTS library_books_origin_check;
ALTER TABLE public.library_books ADD CONSTRAINT library_books_origin_check CHECK (origin IN ('editorial', 'on_demand'));
-- Clé de recherche normalisée (titre + auteur) : une même œuvre n'est créée qu'une fois.
ALTER TABLE public.library_books ADD COLUMN IF NOT EXISTS lookup_key TEXT;
-- Index unique complet (les valeurs NULL restent autorisées en nombre) : utilisable par ON CONFLICT (lookup_key).
CREATE UNIQUE INDEX IF NOT EXISTS library_books_lookup_key_idx ON public.library_books (lookup_key);

-- La règle « une fiche par mois » reste celle de unlock_library_book (migration 0100) : UNIQUE (user_id, unlock_month).
