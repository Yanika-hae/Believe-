# Believe — Étape 0 : audit de la codebase et plan d'intégration

Date : 30/11/2026. Sources lues : cahier des charges complet (Google Doc, 100 % lu), `src/routes/index.tsx` (fichier envoyé), dépôts `Yanika-hae/Believe` (29/10, 100 fichiers) et `Yanika-hae/mon-app-believe` (23/10, 130 fichiers). Les dépôts `Believe.` et `Believe-` sont vides.

---

## 1. Ce que j'ai vraiment entre les mains (point bloquant)

| Élément | État |
|---|---|
| Projet hôte TanStack Start (le fichier `src/routes/index.tsx` importe `@/believe/entry`) | **Absent** : pas de `package.json`, `vite.config`, `__root.tsx`, alias `@/` ni `entry.tsx` |
| `Yanika-hae/Believe` (version la plus récente : compte Google, sync Supabase, cercles d'amis, notifications Web Push, chiffrement par PIN) | **Tronqué** : exactement 100 fichiers, coupé par ordre alphabétique à `reminders.test.tsx`, soit la limite d'upload web de GitHub. **Modules importés mais absents :** `schema`, `secret`, `sync`, `ui`, `util`, `verses`, `share`, `SharePanel`, `SettingsPage`, `SuiviPage`, `Timer`, `vaultops`, `wake`, `webpush`, `testkit`, `testmic`, `testpush`, `testsql`, ainsi que `supabase/schema.sql`, `api/cloud-config.ts`, `package.json` et `styles.css` |
| `Yanika-hae/mon-app-believe` (version plus ancienne, complète, PWA Vite) | Complet, mais sans le compte en ligne ni le chiffrement |

**Conséquence.** Je peux reconstituer environ 90 % de la version récente en combinant les deux dépôts. En revanche, `sync.ts`, `secret.ts`, `vaultops.ts`, `webpush.ts` et surtout **`supabase/schema.sql`** n'existent nulle part. Si des utilisateurs utilisent déjà le compte en ligne actuel (fonctions `bl_*`), migrer sans ces fichiers risque de casser leur session ou leur synchronisation. **Pour garantir le « zéro régression » demandé, il me faut le projet complet**, en zip ou poussé avec `git push` (pas en upload web).

---

## 2. Stack actuelle et stack cible

| Sujet | Actuel | Cible (cahier des charges) | Écart |
|---|---|---|---|
| Framework | React 18 + Vite 5 (PWA). Hôte TanStack Start avec un seul fichier route `/` et `ClientOnly` | React 18 + TanStack Router + Query | Le routage interne est en **hash** (`#/1`…`#/13`, `App.tsx:86`), sur 13 rubriques numérotées |
| Dépendances | `react`, `react-dom`, `@noble/ciphers`, `@supabase/auth-js`, `@electric-sql/pglite` (tests SQL) | + Router, Query, Tailwind, i18next, Zod, Capacitor 6, supabase-js, Stripe, RevenueCat, Sentry, Rive | Aucune dépendance UI aujourd'hui (CSS fait main, sans Tailwind) |
| Validation | Mini-bibliothèque maison `schema.ts` (non-Zod, mais rigoureuse) | Zod partout | Migrer les schémas un par un. Garder le comportement « refus des clés `__proto__` » |
| Backend | Fonctions Vercel `api/ai.ts`, `img.ts`, `yt.ts`, `ext.ts` (+ `cloud-config` absent). Accès par `ACCESS_CODE` partagé | Supabase Edge Functions + JWT | À réécrire en Deno. Le code d'accès est remplacé par le JWT |
| IA | `AI_MODEL` (défaut `gemini-3.5-flash`), limites en mémoire par instance ou Upstash KV | `GEMINI_MODEL_PRIMARY` / `_FALLBACK`, rate-limit par utilisateur | Rate-limit à réimplémenter en Postgres : Supabase n'a pas de Redis intégré |
| Tests | Très bonne base : vitest + jsdom, audit, e2e Chromium, tests de mutation, axe-core | Suite RLS, webhooks, migration | **On garde tout** et on ajoute les tests pgTAP / PGlite pour les RLS |
| Sécurité locale | PIN PBKDF2 (210 k itérations), état chiffré XChaCha20 (`BLV1.`), audios chiffrés AES-GCM | Coffre biométrique / PIN | L'existant est **supérieur** à la spécification : on le conserve et on ajoute la biométrie par-dessus |

---

## 3. Inventaire des données locales (à migrer sans perte)

**localStorage** (préfixe `believe:`, voir `lib.ts`) :
- `believe:v2` contient l'état complet en JSON, **ou chiffré (`BLV1.…`) si un PIN est actif**. Il n'est lisible qu'après déverrouillage.
- `believe:v1` est l'ancienne version, migrée automatiquement en v2.
- `believe:illisible` est une copie de secours d'un état corrompu.
- D'autres clés `believe:*` existent : PIN, coffre, session Supabase chiffrée (`secret.ts`, absent).

**IndexedDB** `BelieveAudioDB` : stores `audios` et `audioMeta` (dictaphone, chiffrés).

**Correspondance État v2 → tables Supabase :**

| Champ local | Table cible | Remarque |
|---|---|---|
| `habits[]` (`id` = `'h1'`, `'h…base36'`) | `habits` | **Les identifiants ne sont pas des UUID.** Je propose un UUID v5 déterministe dérivé de `(user_id, id local)` : un rejeu produit toujours le même UUID, donc l'`UPSERT … ON CONFLICT DO NOTHING` est vraiment idempotent |
| `checks{date: id[]}` | `habit_logs` (une ligne par date et habitude) | Clé unique `(habit_id, completed_date)` |
| `prayers[]` (`k:'g'` = gratitude, `a` = exaucée) | `prayers_gratitude` | Il manque une colonne `answered_at` : **à ajouter** |
| `steps{date:n}` | `steps_logs` | |
| `tasks[]` | `work_schedules` | Vérifier le format de `Task` (`cal.ts`) |
| `consents` (9 accords) | `user_consents` (3 types Art. 9) + `profiles.permissions_json` | `health` → `health_sport`. Les 6 autres accords techniques passent dans `permissions_json` |
| `profile` (sexe, âge, taille, poids, niveau) | ⚠️ aucune colonne | Données de santé : je propose une table `health_profiles` (RLS propriétaire) |
| `notes`, `books`, `meals`, `weights`, `water`, `sleep`, `cycle`, `quiz`, `exo`, `impro`, `prompter`, `playlist`, `course`, `pages`, `archives` | ⚠️ aucune table dans le cahier des charges | **Ces données restent locales** (aucune suppression) jusqu'à la création de tables dédiées. La migration n'efface jamais la clé `believe:v2` |
| `cycle` (suivi menstruel) | — | Donnée Art. 9 : il faut un consentement (le type `health_sport` peut la couvrir, à confirmer) |

---

## 4. Bugs et risques constatés dans le code actuel

1. **Caméra bloquée par la politique de sécurité.** `vercel.json` envoie `Permissions-Policy: camera=()`, ce qui interdit toute caméra en direct (`getUserMedia`). Le « scanner » n'est qu'un `<input type="file" accept="image/*">` sans attribut `capture` (`Sante.tsx:108`, `Sante.tsx:145`). Il n'y a ni machine à états des permissions ni écran de refus.
2. **CSP `connect-src 'self'`.** Elle bloque tout appel direct à Supabase, Stripe ou Sentry depuis le navigateur. La sync actuelle dépend donc d'une configuration du `vercel.json` que je n'ai pas.
3. **Page blanche au chargement.** `ClientOnly fallback={null}` et `Suspense fallback={null}` dans `index.tsx` n'affichent aucun squelette, ce qui contredit la règle des 4 états UI. La balise `description` promet aussi « Vos données restent sur l'appareil », ce qui sera faux après le passage au cloud.
4. **Accès au profil.** Le profil est sur `#/1` (rendu via `PG`). Je n'ai pas pu reproduire le bug, faute du projet hôte. Deux hypothèses probables : (a) quand l'état est verrouillé, `load()` ne peut pas déchiffrer et `S.profile` vaut `null` ; (b) l'hôte TanStack ne déclare que `/`, donc toute URL réelle comme `/profil` donne un 404 côté routeur. **Décrivez-moi le symptôme exact** (écran vide, 404, données qui disparaissent ?).
5. **Appels Gemini.**
   - `AI_IMAGE_MODEL` vaut par défaut `gemini-nano-banana-2.1`, et le README indique que la requête d'image n'a jamais été envoyée au vrai service. Ce nom est à vérifier.
   - Le cahier des charges cite `gemini-1.5-flash` en exemple : ce modèle est retiré chez Google. Il faut utiliser des variables et non des noms codés en dur.
   - Les limites sont indicatives et propres à chaque instance tant que KV n'est pas configuré.
6. **Vocabulaire interdit.** Le README indique que les réponses sont étiquetées « Généré par IA ». C'est contraire à la direction artistique, mais voir le conflit n° 3 ci-dessous.
7. **Thème sombre violet.** `theme_color: #44479a` et `background_color: #0e0f1f` dans `vite.config.ts` correspondent exactement aux codes à bannir.

---

## 5. Contradictions et trous du cahier des charges (à arbitrer avant le lot 1)

| # | Problème | Ma recommandation |
|---|---|---|
| 1 | Le SQL **n'active pas RLS** sur `library_books`, `elegance_lessons`, `shopping_items`, `conversations`, `conversation_members`, `referrals`, `affiliate_clicks`, alors que la règle demande 100 % des tables | J'ajoute RLS et des politiques sur toutes les tables |
| 2 | `CREATE INDEX … WHERE expires_at > NOW()` **échoue** dans PostgreSQL : le prédicat d'un index partiel doit être immuable | Index simple sur `expires_at` |
| 3 | La direction artistique interdit « généré par IA », mais l'EU AI Act (art. 50) et la section 5.6 imposent une **notification explicite** | Une information claire au premier usage, puis une icône (i) « Compagnon Believe : réponses automatisées » et la page légale. Pas d'étiquette sur chaque réponse |
| 4 | Stories et messages « chiffrés de bout en bout », alors que la purge est faite par le serveur et que la modération DSA exige de lire les contenus signalés | Chiffrement en transit et au repos, bucket privé, URL signées de 60 s. **Pas de E2E** (incompatible avec la modération). La mention commerciale est à corriger |
| 5 | « Prières Free = masque local », « Pro = sync Coffre Cloud », mais la migration doit tout envoyer | Les prières d'un compte gratuit restent locales. En Pro, le contenu d'une prière masquée est **chiffré côté client** avant envoi (le serveur ne lit jamais le texte). Cela conserve la sécurité actuelle |
| 6 | Parrainage « 14 jours Pro », mais `subscription_tier` n'a pas de date d'expiration. La « suspension de compte » n'a pas de colonne | Ajouter `pro_until TIMESTAMPTZ`, `subscription_source` (`stripe`, `revenuecat`, `referral`, `admin`) et `is_suspended`, tous trois protégés par le trigger anti-élévation |
| 7 | Le trigger ne protège que 3 colonnes | Je protège aussi `id`, `email`, `pro_until` et `is_suspended`. Le profil est créé par un trigger `on auth.users insert` (aucune politique d'INSERT côté client) |
| 8 | Paquets Capacitor cités : `@capacitor/biometrics` n'est pas un plugin officiel Capacitor. Les noms `@capacitor-community/apple-healthkit` et `health-connect` sont à vérifier | Je validerai les paquets exacts et maintenus sur npm au lot 3, compatibles Capacitor 6, avant installation |
| 9 | Capacitor 6 est imposé alors que des versions plus récentes existent | Je respecte Capacitor 6 sauf avis contraire (Xcode et SDK Android cibles à vérifier pour les stores) |
| 10 | « Zéro cookie » : Stripe Checkout pose des cookies sur le domaine `stripe.com`, strictement nécessaires (antifraude) | Le mentionner dans la politique de confidentialité. Rien côté Believe |
| 11 | Les données de suivi menstruel, poids et repas existent mais ne figurent pas dans le cahier des charges | Les conserver, rangées dans le pilier « Lifestyle → Santé », avec le consentement `health_sport` |
| 12 | Mascotte Rive/Lottie : aucun fichier `.riv` n'est fourni | Je code le composant et la machine à 5 états. Il me faut le fichier `.riv` d'un illustrateur, sinon j'utilise une silhouette SVG provisoire |
| 13 | Mentions LCEN : éditeur, capital, directeur de publication, médiateur | Il me faut ces informations réelles avant la mise en ligne |
| 14 | Free : « 2 suggestions + 3 personnalisées » | Appliqué tel quel. Les habitudes déjà créées au-delà de 3 sont **conservées** (droits acquis, zéro régression) |

---

## 6. Plan de refactoring (architecture feature-first, section 7.1)

Principe : **déplacer sans réécrire**. Chaque fichier existant garde sa logique et ses tests. Seuls les imports changent, puis les écrans passent progressivement au nouveau design system.

```
believe-app/
├── src/
│   ├── app/            routes TanStack (root, 4 piliers, /admin, /legal/*, /auth/callback)
│   │                   + redirection des anciennes adresses #/1…#/13 vers les nouvelles routes
│   ├── features/
│   │   ├── auth/       Onboarding.tsx, cloud.ts (remplacé par supabase-js), account.ts, migration (useOnboardingMigration)
│   │   ├── habits/     Habits.tsx, Reminders.tsx, remind.ts, push.ts, PushCard.tsx, calm-days
│   │   ├── prayers/    Prayers.tsx, Lock.tsx, PinCard.tsx, pin.ts, kdf.ts, keys.ts (coffre + biométrie)
│   │   ├── steps/      health.ts (pas), Sante.tsx (partie pas), plugins natifs
│   │   ├── work/       cal.ts, Pro.tsx, pomo.ts, Timer
│   │   ├── scanner/    nouveau : machine à états (prompt, granted, denied, permanently_denied) + DishArt/dishdraw
│   │   ├── recipes/    rec.ts, Sante.tsx (repas), recipes.test.tsx
│   │   ├── shopping/   nouveau : ShoppingCard, affiliation
│   │   ├── academy/    Academy.tsx, QuizTab, ExoTab, ImproTab, MetroTab, Prompter, quiz*, exo*, impro, metro
│   │   ├── library/    Library, BookDetail, BookParts, Bookmark, MyBooks, books.ts, reading.ts, ext.ts
│   │   ├── podcasts/   MediaPage, Listen, media.ts, Dictaphone (+ idb.ts)
│   │   ├── social/     CirclesPage, circles.ts, BilanPartage, share*, bilan, badges
│   │   ├── ai/         AIPage, ai.ts, dictation.ts
│   │   ├── billing/    nouveau : Paywall, Stripe et RevenueCat unifiés
│   │   └── admin/      nouveau
│   ├── components/ui/  ui.tsx, icons.tsx, Logo, Display, BottomSheet, InfoButton, Skeleton, EmptyState(Lion)
│   └── lib/            supabase.ts, i18n/, offline/ (IndexedDB + file de mutations), sentry.ts, schema (Zod), b64, util
├── supabase/migrations/  0001_core.sql, 0002_rls.sql, 0003_storage.sql, 0004_cron.sql
├── supabase/functions/   une fonction par endpoint de la section 7.2 + _shared/ (cors, auth, zod, gemini)
├── capacitor.config.ts, ios/, android/
└── tests/                existants + rls.test.ts (PGlite), webhooks.test.ts, migration.test.ts
```

**Navigation en 4 piliers.** Les 13 rubriques actuelles sont redistribuées ainsi :
- **Accueil** : stories, habitudes du jour, verset, podomètre, prières (accès rapide).
- **Académie** : bibliothèque, élégance, langues, quiz, exercices, éloquence, médias.
- **Lifestyle** : recettes, courses, shopping, santé et sport, Espace Pro et planning, notes et dictaphone.
- **Communauté** : amis et cercles, partage, messagerie, défis.
- Le profil et les paramètres restent accessibles par l'avatar en haut de l'écran. Les anciens liens `#/n` sont redirigés.

**Ordre d'exécution sans régression :**
1. Fusion des deux dépôts et du projet complet, puis `npm test` et la suite e2e au vert comme référence.
2. Déplacement en `features/`, avec les tests toujours au vert.
3. Lot 1 (base de données et authentification), et ainsi de suite.

---

## 7. Commandes d'installation

```bash
npm i @tanstack/react-router @tanstack/react-query @tanstack/react-query-persist-client @tanstack/query-async-storage-persister idb-keyval
```
```bash
npm i @supabase/supabase-js zod react-i18next i18next i18next-browser-languagedetector
```
```bash
npm i @rive-app/react-canvas @sentry/react @stripe/stripe-js
```
```bash
npm i @capacitor/core@^6 @capacitor/camera@^6 @capacitor/push-notifications@^6 @capacitor/preferences@^6 @capacitor/app@^6 @capacitor/browser@^6 @revenuecat/purchases-capacitor
```
```bash
npm i -D @capacitor/cli@^6 @capacitor/ios@^6 @capacitor/android@^6 tailwindcss@^3 postcss autoprefixer @tanstack/router-plugin @fontsource/playfair-display @fontsource/inter
```
```bash
npm i -g supabase
```

Les polices sont auto-hébergées via `@fontsource`, sans Google Fonts, donc sans appel tiers. Les plugins Santé (HealthKit, Health Connect) et Biométrie seront installés au lot 3, après vérification des paquets compatibles Capacitor 6.

---

## 8. Fichier `.env.example`

Voir le fichier `.env.example` à côté de ce document.

---

## 9. Ce dont j'ai besoin pour passer au lot 1

1. **Le projet complet** (zip, ou `git push` depuis votre ordinateur) : projet TanStack Start avec `src/believe/*` complet, `supabase/schema.sql`, `api/cloud-config.ts`, `package.json`.
2. **Des utilisateurs utilisent-ils déjà le compte en ligne actuel ?** Si oui, la migration doit aussi reprendre les tables `bl_*` existantes.
3. **Le symptôme exact du bug d'accès au profil.**
4. Votre arbitrage sur les points 3, 4, 5 et 6 du tableau de la section 5 (sinon j'applique mes recommandations).
5. Un dépôt GitHub de destination (voir le message dans le chat).
