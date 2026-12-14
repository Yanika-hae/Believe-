---
name: believe
description: Travailler sur l'application Believe (PWA React + Supabase + Capacitor) : ajouter un écran, une migration, une Edge Function, un texte légal, une traduction, une invitation par lien, ou préparer une version. À utiliser dès qu'une tâche touche au dépôt Believe, à son accès réservé aux majeurs, à la communauté (stories, messages, défis), aux paiements Stripe ou RevenueCat, à Supabase ou aux stores.
---

# Skill Believe

Lis d'abord `CLAUDE.md` à la racine : il contient les règles non négociables, la structure et l'état du projet. Ce skill donne les procédures. Réponds toujours en français, simplement, et dis clairement ce qui n'a pas pu être fait.

## Avant de commencer
1. `git status` et la branche courante ; ne fusionne ni ne crée de PR sans demande explicite.
2. Si la tâche touche à un secret (Stripe, Supabase, Gemini, RevenueCat) : **ne demande jamais de coller une clé dans le chat**. Utilise le formulaire sécurisé (`request_credential`) ; après enregistrement, appelle l'API **sans** en-tête d'autorisation (le proxy l'ajoute). Vérifie le mode d'une clé Stripe (`/v1/balance`, champ `livemode`) : **n'écris rien en mode réel** sans accord explicite.
3. Si le réseau bloque un hôte, lis la documentation de l'environnement avant de contourner.

## Procédures

### Ajouter ou modifier un écran
- Place le code dans `src/features/<fonction>/`, route par fragment dans `src/App.tsx` (objet `PG`, `PILLAR_OF`), entrée dans `src/features/hubs/Hubs.tsx` si besoin.
- Texte : le moins possible à l'écran (explications dans un (i)) ; `tr('français')` + traduction dans `src/i18n/screens-en.ts`. Quatre états (`StateView`). Aucune requête serveur sans compte (rends les composants à requêtes seulement quand la session existe : `SignedIn`).
- Contenu d'autrui : toujours « Signaler » et « Bloquer ». Messages : menu au maintien (`MessageMenu`), jamais de bouton permanent.
- Accessibilité : nom accessible = texte visible ; `.chk` pour les cases avec libellé. Vérifie avec `node scripts/a11y-social.cjs`.

### Ajouter une migration
- Nouveau fichier `supabase/migrations/2026…_nom.sql`, **idempotent** (`IF NOT EXISTS`, `DROP … IF EXISTS` puis `CREATE`, `CREATE OR REPLACE`).
- Toute table : `ENABLE ROW LEVEL SECURITY`, droits explicites, politiques ; mets à jour le compteur de `supabase/tests/rls.test.ts` et la liste d'export `EXPORT_TABLES` (`supabase/functions/_shared/account.ts`).
- Fonction sociale : appelle `PERFORM public.require_terms();` en tête et `REVOKE … FROM PUBLIC, anon`, `GRANT … TO authenticated`.
- Écris le test dans `supabase/tests/` (vraies migrations via PGlite) : `npx vitest run supabase/tests`.

### Ajouter une Edge Function
- Dossier `supabase/functions/<nom>/index.ts` avec `serve()` et `requireUser()` de `_shared/http.ts` ; contrat Zod dans `_shared/`. Entrée dans `supabase/config.toml` (`verify_jwt = true` sauf cas justifié).
- Aucune journalisation de contenu ni de secret. Vérifie : `deno check` (voir `CLAUDE.md`).

### Modifier un texte légal
- Édite `src/LegalPage.tsx` / `src/legal.ts`, puis **change `LEGAL_VERSION`** (tout le monde réaccepte). Mets à jour `src/legal.test.tsx` et, si besoin, le tableau des données (confidentialité) et la page IA.

### Genre, mascotte et peu de texte
- Règle de produit (voir « Parcours selon le genre » dans `CLAUDE.md`, **pas encore implémentée**) : si la personne s'identifie comme un homme, toute l'interface, la mascotte (un lion, prénom par défaut = le prénom de l'utilisateur) et les versets (grands hommes de la Bible) s'adaptent. Un seul point de bascule, jamais de copie d'écran ; ne devine jamais le genre.
- **Peu de texte à l'écran** : toute nouvelle explication va dans un (i) (`InfoButton`) ; ne laisse visibles que le titre, les actions et les états. Avant de livrer un écran, supprime chaque phrase d'aide qui n'est pas indispensable.
- Parcours masculin CODÉ (`src/features/gender/`) : lion, 5 étapes (Joseph, Josué, David, Salomon, Daniel), Jésus à chaque étape (`VJ`, Segond 1910 contrôlé mot pour mot par `npm run verify:verses`), `gender(S)` = chemin, `grammar(S)` = accords (`tr()` applique `accord()`), option « Préférer ne pas préciser » (`g = 'N'`, `ui.mascot`). Ateliers (`#/ateliers`, état facultatif `ateliers`, rappel 18 h) : jamais de cours ni de vidéo inventés, seulement un lien de recherche YouTube. Reste à faire : shop homme.
- Versets : domaine public (Segond 1910), toujours référencés, jamais inventés.

### Invitations et liens
- Liens : `friendLink` / `challengeLink` (`src/features/invites/invites.ts`). La capture se fait au lancement (`captureInvites`), l'acceptation après l'écran d'entrée (`InviteSheet`). Ne réintroduis jamais un champ « code à saisir ».

### Contenus (fiches, leçons, vidéos)
- Édite `src/content/academy.json` / `youtube.json`, puis `node scripts/gen-academy-sql.mjs`. Fiches : domaine obligatoire, citations seulement sourcées et du domaine public. Mets à jour les nombres attendus dans `supabase/tests/content.test.ts`.
- Vidéos : uniquement des clips ou chaînes **officiels** ; n'invente aucun identifiant (vérifie par recherche).

### Paiements (Stripe, RevenueCat)
- Guide : `docs/STRIPE.md`. Prix attendus : mensuel 7,99 €, annuel 59,99 € ; secrets `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, `APP_URL`. Toujours en **mode test** d'abord ; webhook : `…/functions/v1/webhooks-stripe`.

### Déployer sur Supabase
- Intégration GitHub : branche de production `main`, dossier `supabase`. Sinon CLI avec jeton `sbp_…` : `supabase link`, `supabase db push`, `supabase functions deploy`, `supabase secrets set …`. Puis `supabase/cron/maintenance.sql` (extensions `pg_cron` et `pg_net`).
- Vérifie ensuite : migrations appliquées, publication Realtime contient `messages`, secrets définis, `ALLOWED_ORIGINS` et `AFFILIATE_ALLOWED_HOSTS` à jour.

### Préparer une version mobile
- `npm run build` puis `npx cap sync` ; checklist `docs/STORES.md` ; textes `docs/STORES-TEXTES.md` (limites de caractères vérifiées). Aucun SDK publicitaire ; `AD_ID` retiré du manifeste Android.

## Vérification finale (obligatoire avant de dire « terminé »)
`npx tsc --noEmit` · `npx vitest run` · `npm run build` · `npm run e2e` · `npm run audit` · `npm run contrast` · `deno check` des fonctions. Rapporte les chiffres réels. Si un contrôle échoue, dis lequel et pourquoi.

## Compte rendu à la personne
Liste : ce qui est fait, les fichiers, les commandes, les contrôles de sécurité, un scénario de test manuel, et **ce qui demande son intervention** (comptes, clés, clic de fusion).
