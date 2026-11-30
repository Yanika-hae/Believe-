# Lot 1 (Phase 1A) : socle base de données, sécurité et authentification

Branche : `lot-1-socle`. `main` reste la version d'origine, intacte.

## 1. Fichiers créés ou modifiés

**Base de données (Supabase, offre gratuite)**
- `supabase/migrations/20261130000100_core_schema.sql` : 34 tables, contraintes, index, fonctions d'accès (`has_pro_access`, `has_consent`, `is_admin`) et triggers. On y trouve notamment `prevent_sensitive_profile_update`, la création automatique du profil, le journal des consentements, la limite de 3 habitudes en gratuit et les garde-fous sur les amitiés, stories et messages.
- `supabase/migrations/20261130000200_rls_policies.sql` : RLS sur 100 % des tables, privilèges par colonne sur `profiles`, et un contrôle final qui **fait échouer la migration** si une table n'a pas RLS.
- `supabase/migrations/20261130000300_storage.sql` : les 4 buckets (`stories-media`, `shopping-assets`, `avatars`, `academy-audio`) et leurs politiques.
- `supabase/config.toml` : fournisseurs Google et Apple, fonction `sync-onboarding-migration`.

**Edge Function**
- `supabase/functions/sync-onboarding-migration/index.ts` : vérifie le JWT, valide la requête avec Zod, applique un UPSERT `ON CONFLICT DO NOTHING` et ne touche jamais au stockage local.
- `supabase/functions/_shared/migration.ts` : contrat Zod partagé avec le client, et planification de la migration.
- `supabase/functions/_shared/uuidv5.ts` : conversion déterministe des anciens identifiants locaux (`h1`, `t…`, `p…`).
- `supabase/functions/_shared/http.ts` : CORS restreint, réponses JSON, authentification, gestion d'erreurs sans fuite d'informations.
- `supabase/functions/import_map.json`.

**Client**
- `src/infra/supabase.ts` : client facultatif. Sans configuration, l'application reste 100 % locale. Une clé secrète placée par erreur côté client est refusée.
- `src/features/auth/useAccount.ts` : session Google/Apple et migration automatique, uniquement quand l'application est déverrouillée, avec reprise au retour du réseau.
- `src/features/auth/AccountCard.tsx` : boutons « Continuer avec Google » et « Continuer avec Apple », état de la synchronisation. La carte est affichée sur la page Profil et à l'écran 1 de l'onboarding.
- `src/features/auth/migration.ts`, `migrationPayload.ts`, `consents.ts`, `profile.ts`.
- `src/Onboarding.tsx` : nouvel onboarding en 3 écrans.
  - Écran 1 : objectif.
  - Écran 2 : autorisations non bloquantes et consentements Art. 9 non pré-cochés, horodatés.
  - Écran 3 : profil facultatif.
- `src/lib.ts` : champs facultatifs `art9` et `ui.goal`. Les anciennes données restent valides.
- `src/App.tsx`, `src/Profil.tsx`, `src/ui.tsx` : branchement du compte.
- `vercel.json` : `connect-src` ouvert à `*.supabase.co` seulement, `camera=(self)`.

**Tests**
- `supabase/tests/rls.test.ts` (35 tests) et `supabase/tests/migration.test.ts` (14 tests) : ils s'exécutent sur un **vrai PostgreSQL 16** (PGlite) avec les migrations réelles.
- `src/features/auth/migration.test.ts` (7 tests) et `src/onboarding.test.tsx` (réécrit, 9 tests).
- `scripts/e2e.mjs` et `scripts/audit.mjs` : mis à jour pour le nouvel onboarding, la nouvelle CSP et la caméra.

## 2. Commandes

```bash
npm install
```
```bash
npm run typecheck && npm test && npm run test:db && npm run check:functions
```
```bash
npm run build && npm run e2e
```

Déploiement sur votre projet Supabase gratuit, une fois créé (voir section 5) :
```bash
npx supabase login
```
```bash
npx supabase link --project-ref VOTRE_REF
```
```bash
npx supabase db push
```
```bash
npx supabase secrets set ALLOWED_ORIGINS=https://votre-domaine.fr,capacitor://localhost,https://localhost
```
```bash
npx supabase functions deploy sync-onboarding-migration
```

## 3. Contrôle sécurité et qualité

| Point | État | Preuve |
|---|---|---|
| RLS sur 100 % des tables | ✅ | Le test « toutes les tables… » et le garde-fou en fin de migration 0200 |
| Les 7 tables oubliées par le cahier des charges sont protégées | ✅ | Test dédié |
| Un utilisateur ne peut pas modifier `role`, `subscription_tier`, `stripe_customer_id`, `pro_trial_ends_at`, `is_suspended` ni `email` | ✅ | 6 tests, plus un test qui accorde par erreur le privilège de colonne : le trigger bloque quand même |
| Aucune lecture des prières ou données de santé d'autrui | ✅ | Cahier des charges 7.4, test n° 1 |
| Données Art. 9 écrites seulement avec un consentement en base | ✅ | Règles RLS `has_consent()` |
| Prières : la base **refuse tout texte en clair**, même venant du serveur | ✅ | `CHECK (content LIKE 'BLV1.%')` |
| Migration idempotente, sans écrasement | ✅ | Second passage réel sur PostgreSQL : 0 insertion, titre modifié ailleurs conservé |
| L'état local n'est jamais modifié ni effacé | ✅ | Tests client, plus l'audit d'origine (182/182) |
| Aucun secret côté client | ✅ | Seules les variables `VITE_*` publiques sont utilisées. Une clé `service_role` est rejetée au démarrage |
| Zéro cookie | ✅ | Session dans localStorage (`believe:sb-auth`, effacée par « Tout supprimer »). Aucun traceur |
| TypeScript strict, zéro `any`, Zod sur les entrées et sorties | ✅ | `tsc` sans erreur, `deno check` sans erreur |
| Non-régression | ✅ | 306 tests, 70 parcours e2e Chromium et l'audit à 182/182 (deux fuseaux horaires) |

## 4. Scénario de test manuel (environ 10 minutes)

1. **Sans compte :** ouvrez l'application en navigation privée.
   - Écran 1 : choisissez « Sport ».
   - Écran 2 : les 3 cases sont décochées. Cochez « Santé et sport ».
   - Écran 3 : remplissez le profil.
   - L'accueil et le verset du jour s'affichent, et tout fonctionne comme avant.
2. **Ajoutez des données :** 2 coches d'habitude, des pas et une tâche avec une date.
3. **Connectez-vous :** Profil, puis « Continuer avec Google ». Après le retour, la carte affiche « Vos données sont synchronisées. »
4. **Vérifiez dans Supabase (Table Editor) :** les habitudes, coches, pas et la tâche sont présents dans `habits`, `habit_logs`, `steps_logs` et `work_schedules`. `user_consents` et `user_consent_events` contiennent vos choix horodatés.
5. **Rechargez la page :** rien n'est dupliqué en base, et les données locales sont toujours là.
6. **Essayez d'élever vos droits :** dans la console du navigateur, une requête `update profiles set role='admin'` est refusée.

## 5. Ce qui demande votre intervention

1. **Créer le projet Supabase (gratuit)** sur supabase.com : choisissez la région Europe (Francfort ou Paris), pour le RGPD. Transmettez-moi ensuite l'**URL du projet** et la **clé publique anon**. Ne me donnez jamais la clé `service_role` par écrit.
2. **Google :** dans Google Cloud Console, créez un « ID client OAuth » de type Web. L'URI de redirection est `https://VOTRE_REF.supabase.co/auth/v1/callback`. Collez l'identifiant et le secret dans Supabase (Authentication, puis Providers, puis Google).
3. **Apple :** « Se connecter avec Apple » exige un **compte Apple Developer (99 $/an)**, qui sera de toute façon nécessaire pour publier sur l'App Store. Il faut un Services ID et une clé `.p8`, à renseigner dans Supabase (Providers, puis Apple). Sans ce compte, le bouton Apple affichera une erreur, mais Google fonctionne.
4. **Supabase gratuit :** un projet gratuit est **mis en pause après 7 jours sans activité** et se réactive en un clic. Les limites (500 Mo de base, 1 Go de stockage, 500 000 appels de fonctions par mois) suffisent largement pour les tests.
5. **Le code de la version du 29/10** (projet hôte, `secret.ts`, `sync.ts`, `vaultops.ts`…) : quand vous l'aurez, je le fusionnerai. En attendant, la sauvegarde cloud des prières est prête côté base et serveur, mais le client ne les envoie pas encore, faute du coffre chiffré de cette version. Elles restent sur l'appareil, ce qui est conforme à votre arbitrage pour l'offre gratuite.

## 6. Limites connues (honnêtement)

- **Bug d'accès au profil :** il n'est toujours pas reproduit, faute de description du symptôme.
- **Textes :** encore en français uniquement. L'internationalisation (react-i18next) et le nouveau design (palette, typographies, navigation 4 piliers) relèvent du lot 3.
- **Tâches sans date :** elles restent locales. Le planning en ligne exige une date de début.
- **Tests sur le vrai service Supabase :** rien n'a pu être testé contre lui, faute de projet. La base est testée sur PostgreSQL 16 avec une reproduction des rôles et des schémas `auth` et `storage`. L'Edge Function est vérifiée par Deno et par la logique partagée, mais elle n'a pas été déployée.
