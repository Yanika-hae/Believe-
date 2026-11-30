-- =====================================================================================
-- Believe — Lot 1 (Phase 1A) — 3/3 : buckets Supabase Storage et politiques d'accès.
-- Convention de chemin pour les fichiers d'utilisateur : « <user_id>/<nom de fichier> ».
-- La purge physique des stories expirées est faite par l'Edge Function /cron-purge-stories (Lot 5) :
-- supprimer une ligne de storage.objects en SQL n'efface PAS le fichier ; seule l'API Storage le fait.
-- =====================================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
    -- Privé : stories 24 h, URL signées de 60 s au plus (durée imposée par le client et l'Edge Function).
    ('stories-media', 'stories-media', false, 15728640, ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
    -- Public : visuels Shopping, écriture admin uniquement.
    ('shopping-assets', 'shopping-assets', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    -- « Public authentifié » : bucket non public (pas d'URL publique), lecture pour tout compte connecté, écriture par le propriétaire.
    ('avatars', 'avatars', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    -- Privé : audio de l'Académie Langues (shadowing), URL signées, écriture admin.
    ('academy-audio', 'academy-audio', false, 31457280, ARRAY['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm'])
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ------------------------------------------------------------------ stories-media
CREATE POLICY stories_media_insert_own ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'stories-media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY stories_media_delete_own ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'stories-media' AND (storage.foldername(name))[1] = auth.uid()::text);
-- Lecture : l'auteur, ou toute personne qui peut voir la story associée (la RLS de public.stories s'applique dans la sous-requête).
CREATE POLICY stories_media_select_visible ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id = 'stories-media' AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR EXISTS (SELECT 1 FROM public.stories s WHERE s.media_url = storage.objects.name)
        )
    );

-- ------------------------------------------------------------------ shopping-assets (lecture publique via URL publique ; écriture admin)
CREATE POLICY shopping_assets_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'shopping-assets' AND public.is_admin());
CREATE POLICY shopping_assets_admin_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'shopping-assets' AND public.is_admin()) WITH CHECK (bucket_id = 'shopping-assets' AND public.is_admin());
CREATE POLICY shopping_assets_admin_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'shopping-assets' AND public.is_admin());

-- ------------------------------------------------------------------ avatars
CREATE POLICY avatars_read_authenticated ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'avatars');
CREATE POLICY avatars_insert_own ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY avatars_update_own ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
    WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY avatars_delete_own ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ------------------------------------------------------------------ academy-audio
CREATE POLICY academy_audio_read_authenticated ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'academy-audio');
CREATE POLICY academy_audio_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'academy-audio' AND public.is_admin());
CREATE POLICY academy_audio_admin_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'academy-audio' AND public.is_admin()) WITH CHECK (bucket_id = 'academy-audio' AND public.is_admin());
CREATE POLICY academy_audio_admin_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'academy-audio' AND public.is_admin());
