# Lot 5 (Phase 3) : Communauté, stories 24 h, messagerie, défis, coaching, Back-Office V2, applications iOS et Android

Branche : `lot-5-social`, créée à partir de `lot-4-contenus`.

## 1. Ce qui a été fait

### Communauté (pilier Communauté : plus aucune mention « Bientôt »)

**Amis & Stories** (`#/amis`)
- **Ajouter une amie :** chaque compte a un code ami (le même que le code d'invitation). La demande se fait avec le code, l'amie l'accepte ou la refuse.
- **Ce que voient les amies :** seulement le prénom, jamais l'e-mail.
- **Stories de 24 h :**
  - **Publication :** la photo est réduite sur l'appareil (1080 px), ce qui retire aussi ses métadonnées comme la position GPS. Elle est déposée dans un dossier privé ; une vidéo peut peser jusqu'à 15 Mo.
  - **Visibilité :** seulement les amies, réglable amie par amie (« Mes stories »).
  - **Affichage :** par une adresse temporaire de 5 minutes ; aucune adresse publique n'existe.
  - **Purge physique :** après 24 heures, la ligne en base **et** le fichier sont effacés par la tâche planifiée.
- **Signaler et bloquer :** chaque story d'une autre personne porte les boutons « Signaler » et « Bloquer ».

**Messagerie** (`#/messages`)
- Conversations privées et groupes (2 à 20 personnes), **uniquement entre amies**, en temps réel (Supabase Realtime, filtré par les règles d'accès).
- **Sur les messages :** « Signaler » sur ceux des autres, « Supprimer » sur les siens, « Bloquer » sur une conversation.
- **Après un blocage :** la conversation privée est fermée en envoi. La personne bloquée ne voit plus la relation et ne peut ni l'effacer ni refaire une demande (vérifié par un test).

**Jeux & Défis** (`#/defis`)
- **Défi de 7 jours** (prière, marche, lecture…) : une validation par jour.
- **Quiz à deux :** 5 questions tirées de la banque vérifiée, aucune question générée.
- **Rejoindre :** par un code de 6 caractères, 20 participantes au maximum. Le classement n'est visible que des participantes.

**Messages de l'équipe Believe :** les décisions de modération et les réponses aux signalements s'affichent en haut de « Amis & Stories ».

### Coaching sportif (rubrique Sport > Programmes, « Ma coach sportive »)
- **Ce qu'on choisit :** objectif (forme, renforcement, souplesse, cardio, détente), niveau, durée de 10 à 60 minutes, lieu.
- **Ce qu'on reçoit :** une séance en trois parties (échauffement, séance, retour au calme), avec la description de chaque mouvement.
- **Aucune donnée de santé** n'est demandée ni envoyée.
- **Limites :** une séance sur mesure par jour en gratuit, puis une invitation douce à Believe Pro ; 20 par jour en Pro.
- **Sans compte, ou si le service ne répond pas :** une séance prête est proposée, toujours valide.

### Back-Office V2 (`#/admin`, onglet « Modération »)
- **File des signalements :** chacun s'affiche avec un aperçu du contenu (une story via une adresse temporaire de 2 minutes).
- **Décision motivée obligatoire** (DSA), au choix : retirer le contenu (le fichier d'une story est effacé), suspendre le compte, ou classer sans suite.
  - La personne concernée reçoit l'exposé des motifs, avec la voie de contestation.
  - L'auteur du signalement reçoit une réponse.
  - Tout est journalisé dans `audit_logs`.
- **Statistiques :** actives sur 7 et 30 jours, nouvelles inscrites, rétention à 7 jours, stories en ligne, messages, amitiés, défis en cours, signalements à traiter.

### Tâche planifiée et comptes inactifs
- **Fonction `maintenance`,** appelée toutes les heures par `pg_cron` et protégée par un secret :
  - purge physique des stories expirées ;
  - comptes inactifs depuis 3 ans : un avertissement 30 jours avant, puis la suppression complète (fichiers et compte).
  - Un compte avec un abonnement en cours ou un compte administrateur n'est jamais supprimé automatiquement.
- **Dernière activité :** elle est signalée une fois par session, sans aucun contenu.

### Applications iOS et Android (Capacitor 6)
- **Projets natifs :** `android/` et `ios/` sont générés ; `capacitor.config.ts` contient l'identifiant `app.believe.mobile`.
- **Modules officiels (versions exactes) :**
  - `@capacitor/android@6.2.4`, `@capacitor/ios@6.2.4` ;
  - `@capacitor/local-notifications@6.1.3`, `@capacitor/camera@6.1.3`, `@capacitor/app@6.0.3` ;
  - `@aparajita/capacitor-biometric-auth@8.0.2` ;
  - `capacitor-health@0.0.14`.
- **Couche native `src/native/`,** chargée seulement sur mobile (le Web ne la télécharge pas) :
  - **Biométrie :** Face ID, Touch ID ou empreinte sur l'écran de verrouillage et pour le coffre des prières, avec repli sur le PIN.
  - **Notifications locales :** les rappels d'habitudes de 8 h, 13 h et 20 h sont programmés sur l'appareil, avec un texte neutre.
  - **Caméra native.**
  - **Pas du jour :** importés depuis Apple Santé ou Health Connect, en lecture seule, après le consentement santé.
- **Confidentialité :**
  - **Android :** l'identifiant publicitaire est retiré du manifeste (`AD_ID` en `tools:node="remove"`), et la sauvegarde cloud des données locales est désactivée.
  - **iOS :** les textes d'autorisation sont en français, avec un manifeste de confidentialité `PrivacyInfo.xcprivacy` sans pistage.
  - **Partout :** aucun SDK publicitaire, aucun IDFA ni AAID.

### Compléments du lot 4 livrés en même temps
- **Mascotte :**
  - en couleur, avec une crinière qui s'étoffe à chaque étape ;
  - 5 émotions de plus : danse, amour, surprise, fierté, clin d'œil ;
  - des micro-mouvements permanents et des émotions spontanées ;
  - partout, son prénom remplace le mot « lionne ».
- **Bibliothèque :**
  - 20 fiches dans 16 domaines et métiers, avec des citations sourcées ;
  - offre gratuite : **une fiche par mois**, au choix dans tous les domaines, gardée ensuite, avec des suggestions qui changent chaque jour ;
  - Believe Pro : toutes les fiches, et une fiche pour **n'importe quel livre ou auteur** (fonction `library-fiche`). Le modèle ne fournit aucune citation, pour éviter toute invention, et une même œuvre n'est créée qu'une fois.
- **Écoutes :** une sélection YouTube officielle (louange, danse, podcasts), avec les chaînes Métiers, Débats et Actualité toujours à jour.
- **Shop :**
  - 25 produits (17 beauté et soins reliés aux leçons, 8 tenues avec leur composition) ;
  - « Ma liste » et les liens d'achat.

## 2. Fichiers principaux
- **Base :** `supabase/migrations/20261130000800_social.sql`.
  - Fonctions : `request_friend`, `my_friends`, `block_user`, `start_conversation`, `create_group`, `my_conversations`, `story_feed`, `purge_expired_stories`, `join_challenge`, `challenge_board`, `inactive_accounts`, `touch_activity`, `admin_social_metrics`.
  - Table `user_notices`, et la règle de suppression des amitiés corrigée.
  - Également : `0550`, `0650` et `0750` pour les compléments du lot 4.
- **Fonctions serveur :**
  - `maintenance`, `admin-moderate`, `ai-coach`, `library-fiche` ;
  - modules partagés `_shared/coach.ts`, `_shared/moderation.ts`, `_shared/guard.ts`, `_shared/fiche.ts`.
- **Tâche planifiée :** `supabase/cron/maintenance.sql`.
- **Application :**
  - `src/features/social/` (`api`, `common`, `FriendsPage`, `MessagesPage`, `ChallengesPage`) ;
  - `src/features/coach/CoachCard.tsx`, `src/features/admin/ModerationTab.tsx`, `src/native/index.ts` ;
  - `src/Lock.tsx` (biométrie) et `src/features/steps/StepsCards.tsx` (Santé).
- **Mobile :** `capacitor.config.ts`, `android/`, `ios/`.
- **Tests :** `supabase/tests/social.test.ts`, `supabase/tests/lot5.test.ts`, `src/features/social/social.test.tsx` et les mises à jour des tests existants.

## 3. Commandes et résultats

| Commande | Résultat |
|---|---|
| `npx tsc --noEmit` | OK |
| `npx vitest run` | **519 / 519** (dont 144 tests sur les vraies migrations Postgres 16 via PGlite) |
| `deno check` (16 Edge Functions) | OK |
| `npm run build` | OK |
| `npm run e2e` | **70 / 70** (Chromium réel) |
| `npm run audit` | **182 / 182** |
| `npm run contrast` | OK |
| `npx cap add android` et `npx cap add ios` | projets générés (la compilation native demande Android Studio et Xcode) |

## 4. Sécurité
- **RLS :** active sur les 36 tables (le test échoue si une table en manque).
- **Fonctions sociales :** toutes SECURITY DEFINER avec `search_path` vide, et elles vérifient `auth.uid()`. Le profil des autres n'est jamais lisible : seul le prénom est exposé, par une fonction dédiée.
- **Blocage :** il ne se contourne pas (ni suppression de la relation, ni nouvelle demande, ni message privé).
- **Fonctions réservées au serveur :** `purge_expired_stories` et `inactive_accounts` sont refusées à tout client (vérifié).
- **Tâche planifiée :** protégée par un secret comparé à temps constant, rangé dans Vault côté base.
- **Modération :** chaque décision est motivée (10 caractères au moins), notifiée et journalisée. L'identité de l'auteur d'un signalement n'est jamais transmise à la personne signalée.
- **Export RGPD :** il inclut les notices. Le test de couverture des clés étrangères passe.
- **Aucun secret côté client :** seuls des noms de variables apparaissent dans le code livré.

## 5. Test manuel (deux comptes A et B)
1. **Devenir amies :** A va dans Communauté > Amis & Stories et copie son code ami. B saisit ce code ; A accepte la demande.
2. **Story :** A publie une photo en story. B la voit, la signale avec le motif « Arnaque ou spam ». Le lendemain, la story a disparu, en base comme dans le stockage.
3. **Messages :** B touche « Écrire » sur A et envoie un message. A le reçoit sans recharger la page.
4. **Blocage :** A bloque B. B ne peut plus écrire à A et ne retrouve plus A dans sa liste.
5. **Modération :** l'administratrice ouvre Back-Office > Modération et voit le signalement de la story. Elle écrit un motif, puis touche « Retirer le contenu ». A reçoit le motif, et B une réponse.
6. **Défi :** A lance « 7 jours de prière » et partage le code. B le rejoint. Chacune touche « J'ai tenu aujourd'hui » et le classement se met à jour.
7. **Coaching :** dans Sport > Programmes, choisir « Souplesse » et 20 minutes, puis préparer la séance. Recommencer en gratuit : une séance prête s'affiche, avec l'invitation à Believe Pro.
8. **Sur téléphone :**
   - avec un PIN défini, fermer puis rouvrir l'application : Face ID ou l'empreinte est proposé ;
   - le rappel d'habitudes de 13 h arrive application fermée ;
   - « Importer mes pas » lit Apple Santé ou Health Connect.

## 6. Ce qui demande ton intervention
1. **Supabase :**
   - `supabase db push` (migrations 0100 à 0800), puis `supabase functions deploy` (16 fonctions) ;
   - définir `MAINTENANCE_SECRET`, puis exécuter `supabase/cron/maintenance.sql` (après avoir activé `pg_cron` et `pg_net`) ;
   - Database > Replication : vérifier que `messages` est dans la publication `supabase_realtime` (la migration l'ajoute si elle existe).
2. **Applications mobiles :** voir `docs/STORES.md` (comptes développeur, icônes, capacités HealthKit, signature, fiches des stores).
3. **Clé Gemini :** elle active le coaching sur mesure et les fiches à la demande. En attendant, les séances prêtes fonctionnent, et les fiches à la demande annoncent « très bientôt ».
4. **Modération :** désigner une personne qui traite les signalements, avec un délai cible de 24 h. Le formulaire de contestation passe pour l'instant par Paramètres > Aide (adresse de contact à renseigner dans `src/legal.ts`).
