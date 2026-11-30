# Lot 4 (Phase 2) : Académie Élégance & Langues, Bibliothèque enrichie, Élan & Podcasts, partage d'évolution, parrainage

Branche : `lot-4-contenus`, créée à partir de `lot-3-ux`. Captures mobiles (Chromium réel, thème sombre) : `docs/captures-lot4/`.

## 1. Ce qui a été fait

**Contenus de départ (une seule source)**
- `src/content/academy.json`, validé par Zod au chargement (`src/features/academy/content.ts`). Il contient :
  - 12 leçons d'Élégance & Soins ;
  - 6 leçons de langues (anglais et français, A1 gratuit et A2 Believe Pro, 40 mots) ;
  - 2 fiches de lecture d'œuvres du domaine public (L'Imitation de Jésus-Christ, Rilke).
- Le générateur `scripts/gen-academy-sql.mjs` produit la migration `20261130000600_academy_content.sql`. Elle est idempotente (`ON CONFLICT DO NOTHING`) : l'application et la base ont donc toujours le même contenu.

**Académie Élégance & Soins** (`#/elegance`)
- Une leçon par jour : bienséance, art de la table, style, soins. L'offre gratuite débloque la leçon suivante le lendemain.
- La progression est synchronisée avec un compte (`user_academy_progress`).
- **Profil corps et cheveux :**
  - c'est une donnée sensible (article 9 du RGPD) ;
  - il faut un consentement explicite, non pré-coché et horodaté ;
  - la base refuse ce profil sans ce consentement (trigger).

**Académie Langues** (`#/langues`)
- Niveaux A1 à C2.
- Répétition espacée (Leitner, intervalles de 0, 1, 3, 7, 16 et 35 jours) et révisions du jour.
- Shadowing avec la voix de l'appareil, sans aucun envoi.

**Bibliothèque enrichie** (rubrique 12)
- Fiches structurées : résumé, points clés, à retenir, axes de débat, « Et aujourd'hui ».
- **Offre gratuite : 1 fiche par mois.** La règle s'applique sur l'appareil et dans la base (`unlock_library_book`). Avec Believe Pro, tout le catalogue est ouvert.
- Les fiches publiées depuis le Back-Office complètent celles intégrées à l'application.

**Élan, Louange & Podcasts** (rubrique 10)
- Écoutes publiées depuis le Back-Office, avec un filtre (Élan, Louange, Danse, Podcasts).
- **Lecteur persistant :** la lecture continue quand on change de rubrique, grâce au mini-lecteur au-dessus de la barre du bas.
- **Reprise à la dernière position :** elle est gardée sur l'appareil et dans le compte (`user_media_progress`).

**Back-Office : nouvel onglet « Bibliothèque et écoutes »**
- Formulaires validés par Zod : au moins 1 point clé et 1 « à retenir » pour une fiche, une adresse **https** obligatoire pour une écoute.
- L'écriture est réservée aux administrateurs (RLS).

**Ma lionne & Invitations** (`#/evolution`, pilier Communauté)
- **Carte d'évolution au format story 1080 × 1920**, dessinée sur l'appareil.
  - Elle montre la lionne (le même dessin qu'à l'écran), son prénom, son étape (Ruth à Esther) et sa vertu, la jauge vers l'étape suivante, les points, la série, le taux d'habitudes de la semaine, les badges et les 5 domaines de vie.
  - Partage par le menu du téléphone, ou téléchargement si ce menu n'existe pas.
  - **Aucune donnée sensible :** jamais le nom d'une habitude, une prière, une note ni une donnée de santé (vérifié par un test). L'aperçu à l'écran montre exactement les lignes peintes sur l'image.
- **Invite un proche : 14 jours de Believe Pro pour les deux.**
  - Chaque compte a un lien personnel `…/?ref=CODE`.
  - Le code reçu est gardé sur l'appareil jusqu'à la connexion, puis envoyé une seule fois au serveur. La lionne annonce ensuite le résultat (en tutoyant).

## 2. Sécurité du parrainage

Tout est décidé côté serveur, dans une seule fonction SQL atomique : `claim_referral()` (migration `20261130000700_referrals.sql`).
- **Qui peut l'appeler :** seulement `service_role`, donc uniquement l'Edge Function `referral-claim`. L'identité de la filleule vient du JWT vérifié. Un client ne peut ni appeler la fonction ni écrire dans `referrals`.
- **Règles appliquées :**
  - code au bon format et marraine existante non suspendue ;
  - **pas d'auto-parrainage** ;
  - **compte de la filleule créé il y a moins de 7 jours** ;
  - **une seule fois par filleule** (verrou de ligne et contrainte `UNIQUE referred_id`) ;
  - **plafond de 10 récompenses par marraine sur 365 jours**. Au-delà, seule la filleule reçoit ses jours.
- **La récompense :** `pro_trial_ends_at` est prolongé de 14 jours (les jours se cumulent) et chaque récompense est inscrite dans `audit_logs`.
- **Réponses côté application :**
  - un refus définitif efface le code sur l'appareil ;
  - une panne réseau le garde pour réessayer.
- Le parrainage figure dans l'export RGPD et part avec la suppression du compte (cascade).

## 3. Fichiers

**Nouveaux fichiers**
- Base : `supabase/migrations/20261130000600_academy_content.sql` et `20261130000700_referrals.sql`.
- Fonctions serveur : `supabase/functions/referral-claim/index.ts` et `_shared/referral.ts`. `config.toml` est complété (`verify_jwt = true`).
- Contenus : `src/content/academy.json` et `scripts/gen-academy-sql.mjs`.
- Académie : `src/features/academy/` (`content`, `elegance`, `progress`, `ElegancePage`, `languages`, `LanguagesPage`, tests).
- Bibliothèque et écoutes : `src/features/library/EditorialBooks.tsx`, `src/features/media/player.tsx` et `MediaLibrary.tsx`.
- Back-Office : `src/features/admin/ContentTab.tsx`.
- Partage et parrainage : `src/features/share/` (`evolution.ts`, `EvolutionPage.tsx`, `referral.ts`, `useReferral.ts`).
- Tests :
  - `supabase/tests/content.test.ts` et `referral.test.ts` ;
  - `src/features/library/library2.test.tsx` et `src/features/share/share4.test.tsx`.

**Fichiers modifiés :** `App.tsx` (routes et réclamation du parrainage), `Library.tsx`, `MediaPage.tsx`, `AdminPage.tsx`, `Hubs.tsx`, `profile.ts` (`referral_code`), `lib.ts`, `i18n`, `styles.css`, `vercel.json`, `scripts/e2e.mjs`.

## 4. Commandes et résultats

| Commande | Résultat |
|---|---|
| `npx tsc --noEmit` | OK |
| `npx vitest run` | **489 / 489** (41 fichiers, dont 121 tests sur les vraies migrations Postgres 16 via PGlite) |
| `deno check` (12 Edge Functions) | OK |
| `npm run build` | OK |
| `npm run e2e` | **70 / 70** (Chromium réel) |
| `npm run audit` | **182 / 182** |
| `npm run contrast` | OK (≥ 4,5:1 dans les 3 thèmes) |

Le code livré au navigateur ne contient aucune valeur secrète. On y trouve seulement des noms de variables dans les messages d'aide, et le garde-fou qui refuse une clé `service_role`.

## 5. Test manuel

1. **Accueil → Académie → Élégance & Soins.** Lis la leçon du jour, puis marque-la comme faite. La suivante est annoncée pour demain.
2. **Académie → Langues.**
   - Choisis l'anglais A1 et ajoute les mots.
   - Fais les révisions du jour, puis le shadowing (écoute et répète).
   - Ouvre A2 : la paywall s'affiche (offre gratuite).
3. **Bibliothèque.**
   - Sans compte Pro, ouvre une fiche : c'est la « fiche du mois ».
   - Ouvre l'autre fiche : la paywall s'affiche.
4. **Back-Office** (compte admin) → onglet « Bibliothèque et écoutes ».
   - Publie une écoute en `https`.
   - Va dans Élan, Louange & Podcasts et lance-la. Change de rubrique : le mini-lecteur reste.
   - Ferme le lecteur, puis relance l'écoute : elle reprend à la même position.
5. **Communauté → Ma lionne & Invitations.**
   - Touche « Partager ma carte ». Sur téléphone, le menu de partage s'ouvre ; sur ordinateur, l'image 1080 × 1920 se télécharge.
   - Vérifie qu'aucune habitude n'est nommée sur l'image.
6. **Parrainage** (2 comptes).
   - Compte A : copie le lien d'invitation.
   - Dans une fenêtre privée, ouvre le lien et crée le compte B.
   - La lionne annonce « 14 jours de Believe Pro offerts ».
   - Côté A, la carte affiche « 1 invitation récompensée ».
   - Rouvre le lien avec B : le serveur répond « déjà prise en compte ».

## 6. Ce qui demande votre intervention

1. **Projet Supabase gratuit** (région UE).
   - Envoyez-moi l'URL et la clé `anon` (publique). Ne mettez jamais la clé `service_role` dans le chat.
   - Puis lancez :
     - `supabase db push` (migrations 0100 à 0700) ;
     - `supabase functions deploy` (12 fonctions) ;
     - `supabase secrets set APP_URL=… ALLOWED_ORIGINS=…`.
2. **`VITE_APP_URL`** : l'adresse publique de l'application. Elle sert à construire les liens d'invitation.
3. **Compte administrateur :** `UPDATE public.profiles SET role = 'admin' WHERE email = '…';` (éditeur SQL de Supabase).
4. **Contenus audio :** déposez les fichiers dans le bucket `academy-audio` (ou une autre adresse https), puis publiez-les depuis le Back-Office. Les droits musicaux (louange, danse) sont à votre charge.
5. **Rappel des lots précédents :**
   - client OAuth Google et compte Apple Developer ;
   - produits et webhook Stripe de test ;
   - clé Gemini plus tard (projet avec facturation et plafond de budget) ;
   - identité de l'éditeur dans `src/legal.ts`.

## 7. Suite : lot 5

- Stories de 24 h avec purge physique (cron), messagerie en temps réel, défis et quiz à deux.
- Coaching sportif par le Compagnon.
- Back-Office V2 : modération DSA et statistiques.
- Capacitor 6 : biométrie, HealthKit et Health Connect, notifications locales, caméra native.
- Checklist des stores et purge des comptes inactifs depuis 3 ans.
