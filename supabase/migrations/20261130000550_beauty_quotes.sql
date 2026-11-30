-- Lot 4 (compléments) : maquillage et soins reliés au shop, citations dans les fiches de lecture.
-- Idempotente : chaque contrainte est supprimée puis recréée, chaque colonne ajoutée seulement si absente.

-- Leçons d'Élégance : nouvelle catégorie « maquillage ».
ALTER TABLE public.elegance_lessons DROP CONSTRAINT IF EXISTS elegance_lessons_category_check;
ALTER TABLE public.elegance_lessons ADD CONSTRAINT elegance_lessons_category_check CHECK (category IN ('bienseance', 'art_table', 'vestimentaire', 'soin_corps', 'maquillage'));

-- Shop : nouvel espace « beaute » (maquillage et soins) et étiquettes reliant un produit aux leçons.
ALTER TABLE public.shopping_items DROP CONSTRAINT IF EXISTS shopping_items_space_check;
ALTER TABLE public.shopping_items ADD CONSTRAINT shopping_items_space_check CHECK (space IN ('courses', 'elegance', 'beaute'));
ALTER TABLE public.shopping_items ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.shopping_items DROP CONSTRAINT IF EXISTS shopping_items_tags_check;
ALTER TABLE public.shopping_items ADD CONSTRAINT shopping_items_tags_check CHECK (cardinality(tags) <= 10);
CREATE INDEX IF NOT EXISTS shopping_items_tags_idx ON public.shopping_items USING GIN (tags);

-- Fiches de lecture : domaine (métier ou discipline) pour le filtre de la Bibliothèque.
ALTER TABLE public.library_books ADD COLUMN IF NOT EXISTS domain TEXT NOT NULL DEFAULT 'Culture générale';
ALTER TABLE public.library_books DROP CONSTRAINT IF EXISTS library_books_domain_check;
ALTER TABLE public.library_books ADD CONSTRAINT library_books_domain_check CHECK (char_length(domain) BETWEEN 2 AND 60);

-- Fiches de lecture : citations des auteurs [{ "text": …, "source": … }].
ALTER TABLE public.library_books ADD COLUMN IF NOT EXISTS quotes_json JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.library_books DROP CONSTRAINT IF EXISTS library_books_quotes_check;
ALTER TABLE public.library_books ADD CONSTRAINT library_books_quotes_check CHECK (jsonb_typeof(quotes_json) = 'array' AND jsonb_array_length(quotes_json) <= 12);
