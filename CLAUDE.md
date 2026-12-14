# Believe : mémoire du projet pour Claude

Believe est une application de croissance personnelle d'éthique chrétienne, ouverte à toutes mais **réservée aux personnes de 18 ans ou plus** : habitudes, prière, élégance et soins, langues, bibliothèque de fiches de lecture, écoutes, sport, communauté. Elle existe en **PWA Web** et en **applications iOS et Android** (Capacitor 6). La personne qui la fait faire écrit en **français** : réponds-lui en français, simplement, sans jargon, et dis ce que tu n'as pas pu faire.

## Règles non négociables (ne jamais déroger)
1. **Zéro régression, zéro perte de données.** Les données locales (`believe:v2`) ne sont jamais supprimées ni modifiées par une migration ; les nouveaux champs d'état sont facultatifs (`V.opt`) et copiés dans `convert()` (`src/lib.ts`).
2. **Zéro secret côté client.** `GEMINI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `REVENUECAT_WEBHOOK_SECRET`, `MAINTENANCE_SECRET` restent dans les Edge Functions. Jamais dans le dépôt, le chat ou un `.env` commité. Seules les clés publiques (`VITE_*`) vont dans l'application.
3. **RLS sur 100 % des tables** (un test échoue si une table en manque) ; fonctions `SECURITY DEFINER` avec `search_path` vide qui vérifient `auth.uid()`.
4. **Accès réservé aux majeurs** : voir « Accès » ci-dessous. Aucun âge ni date de naissance n'est conservé.
5. **Aucune donnée bancaire stockée.** Webhooks vérifiés par signature et rendus idempotents.
6. **Zéro pistage** : pas de cookie publicitaire, pas d'IDFA ni d'AAID, pas de SDK publicitaire.
7. **Données sensibles (art. 9 RGPD)** : consentement explicite, jamais pré-coché, horodaté, retirable ; santé, prières et profil corps et cheveux.
8. **Suppression de compte, export, « Restaurer mes achats », Signaler et Bloquer** sur tout contenu d'autrui : toujours présents.
9. **Pas de « généré par IA », « crédits » ni « prompt »** dans l'interface : on dit « Compagnon », « Conseil du Compagnon ». La transparence IA reste dans les boutons (i) et les pages légales.
10. **Ne copie ni images, ni textes, ni musiques protégés.** Les écoutes passent par le lecteur YouTube officiel (youtube-nocookie) : aucun téléchargement. Citations : seulement du domaine public, sourcées ; ne fabrique jamais une citation.
11. **N'invente jamais l'identité juridique de l'éditeur** (`src/legal.ts` : champs vides = « à renseigner »), ni de prix, d'avis ou de témoignages.
12. **Peu de texte à l'écran : privilégier les boutons (i).** Un écran = un titre, des actions, des icônes ; toute explication longue va dans la feuille du bas d'un (i) (`InfoButton`). Une phrase d'aide visible = l'exception. Ne rajoute pas de paragraphes d'explication sous les boutons.
13. Réponds de façon vérifiable : annonce les échecs avec leur sortie, ne dis pas « fait » sans l'avoir exécuté.

## Pile et structure
- **Application** : React 18 + TypeScript strict (pas de `any`) + Vite 5 PWA, **routage par fragment** (`#/4`, `#/amis`, `#/messages/<id>`, `#/legal/<section>`…). Pas de TanStack Router (zéro régression). Tailwind 3.4 sans preflight, icônes Lucide, polices auto-hébergées (Inter, Playfair Display).
- **État local** : `believe:v2` (State v2, validé par `src/lib.ts`), `localStorage` + IndexedDB. Données serveur : TanStack Query avec persistance IndexedDB.
- **i18n** : react-i18next (`src/i18n/fr.ts`, `en.ts`) pour les écrans de base ; pour les écrans récents, `tr('texte français')` (`src/i18n/tr.ts`) avec le dictionnaire `src/i18n/screens-en.ts`. Un texte absent de ce dictionnaire s'affiche en français. **Tout nouveau texte d'écran** : l'envelopper dans `tr()` et ajouter sa traduction anglaise.
- **Backend** : Supabase (PostgreSQL, Auth Google/Apple, Storage privé, Realtime, Edge Functions Deno, `pg_cron`). Migrations dans `supabase/migrations/` (0100 à 0850, **idempotentes**, à ne jamais renommer ni réordonner ; toute évolution = nouveau fichier).
- **Edge Functions** (`supabase/functions/`, 18) : `sync-onboarding-migration`, `ai-consult`, `scanner-analyze`, `ai-coach`, `coach-feedback`, `library-fiche`, `stripe-checkout`, `stripe-portal`, `webhooks-stripe`, `webhooks-revenuecat`, `account-export`, `account-delete`, `affiliate-redirect`, `referral-claim`, `admin-users`, `admin-moderate`, `maintenance`. Modules partagés dans `_shared/`. `supabase/config.toml` : `verify_jwt=false` seulement pour les webhooks, `affiliate-redirect` et `maintenance` (authentifiés autrement).
- **Mobile** : `capacitor.config.ts`, `android/`, `ios/`, couche native chargée à la demande dans `src/native/` (biométrie, notifications locales, caméra, Apple Santé / Health Connect). Checklist : `docs/STORES.md`, textes : `docs/STORES-TEXTES.md`.
- **Fonctionnalités** dans `src/features/<nom>/` : `access` (écran d'entrée), `auth`, `billing`, `social`, `invites`, `lioness` (mascotte, chemin de croissance), `academy`, `library`, `media`, `shopping`, `coach`, `share`, `admin`, etc. Écrans historiques à la racine de `src/`.
- **Contenus de départ** : source unique `src/content/academy.json` (leçons, langues, fiches avec citations) et `src/content/youtube.json` ; `node scripts/gen-academy-sql.mjs` régénère `…0600_academy_content.sql` (un test vérifie qu'il est à jour).

## Accès (écran d'entrée, `src/features/access/`)
- Personne n'entre sans : **âge saisi ≥ 18** + quatre cases **jamais pré-cochées** (CGU et CGV, confidentialité, usage de l'IA, traitement des données RGPD). Valable **sans compte**, avec Google, avec Apple.
- Preuve locale : clé `believe:gate` `{v, at, adult:true, docs, synced}`, valide seulement si `v === LEGAL_VERSION` (`src/legal.ts`). **Modifier un document légal = changer `LEGAL_VERSION`** : tout le monde réaccepte.
- Moins de 18 ans : rien n'est enregistré, verrou de 24 h sur l'appareil (`believe:minor`).
- Avec un compte : `accept_terms(version, age, docs)` enregistre la preuve (`terms_acceptances`, sans âge) ; sur appareil neuf, `my_terms()` évite de tout réaccepter si la version est à jour. Les colonnes `profiles.terms_*` / `adult_confirmed_at` ne sont pas modifiables par le client.
- **Serveur** : stories, messages, défis, amitiés et toutes les fonctions sociales exigent `has_accepted_terms()` ; `useAccount(S, locked || !gate)` empêche toute synchronisation avant l'accord.
- Effacer ses données (« Tout supprimer ») efface aussi l'accord : l'écran d'entrée revient au lancement suivant (pas dans la foulée).

## Communauté (règles de produit décidées)
- **Invitation par lien uniquement, plus aucun code à saisir** : `…/?ref=CODE` (amie + parrainage 14 jours Pro pour les deux) et `…/?defi=CODE` (défi). Le lien est gardé jusqu'à ce que la personne ait passé l'écran d'entrée (et se soit connectée), puis une feuille propose « Accepter » (`src/features/invites/`). `accept_friend_invite` crée directement l'amitié (l'invitante a consenti en partageant) sauf blocage.
- **Demandes et nouvelles amies : notifications éphémères** (bulle de la mascotte, ~7 s), pas de carte permanente.
- **Messages : tout se fait en MAINTENANT le message** (appui long 450 ms, clic droit, ou Entrée / touche Menu au clavier) : Copier, Coller, Modifier (les siens, 15 minutes, mention « modifié »), Supprimer (les siens, avec confirmation), Signaler et Bloquer (ceux des autres). Aucun bouton permanent sur les messages.
- Stories : 24 h, photo réduite sur l'appareil (métadonnées retirées), stockage privé, adresses temporaires, **purge physique** (ligne + fichier) par la tâche `maintenance`. Le blocage ne se contourne pas (tests).
- Modération DSA : décision motivée obligatoire, notice à la personne concernée (voie de contestation), réponse à l'auteur du signalement, journal d'audit.

## Parcours selon le genre (décision de produit : À IMPLÉMENTER, pas encore codé)
Le genre vient du profil (champ `g`, déjà demandé à l'accueil guidé). Quand la personne s'identifie comme **un homme**, **toute l'interface s'adapte** ; pour une femme, rien ne change.
- **Mascotte** : un **lion** (crinière, même style kawaii en couleur) au lieu de la lionne ; mêmes 5 humeurs et 5 émotions, 5 étapes de croissance. **Prénom par défaut = le prénom de la personne** (champ `profile.name`) ; elle peut le changer. (Pour les femmes : inchangé, « Grâce » par défaut.)
- **Versets et figures** : les versets du jour, les étapes et les paroles de la mascotte s'appuient sur **les grands hommes de la Bible** (Joseph, Josué, David, Salomon, Daniel, Néhémie, Paul, Pierre…). **Jésus est présent partout** (versets du jour, chaque étape, paroles de la mascotte : ses paroles des Évangiles, Segond 1910, avec référence) et **on reste sur 5 étapes pour tout le monde** (décision : pas d'étape 6, `Stage` reste 0 à 4, aucune extension). Parcours masculin : Joseph (intégrité), Josué (courage), David (le cœur), Salomon (sagesse), Daniel (fidélité sous pression), chacune éclairée par un enseignement ou l'exemple de Jésus (servir, aimer, humilité). Domaines de vie identiques. Versets : Segond 1910 ou autre texte du domaine public, toujours avec la référence ; ne jamais fabriquer ni paraphraser un verset en le faisant passer pour une citation.
- **Langue** : accords grammaticaux au masculin (« amie » → « ami », « majeure » → « majeur », « fière » → « fier »…), tournures neutres quand c'est possible. Prévois un seul point de bascule (une fonction `gender(S)` et des variantes dans le dictionnaire de `tr()`), pas de copie des écrans. Les écrans légaux restent neutres.
- **Shop pour les hommes** : accessible, orienté **homme d'affaires** (costumes, vestes, chemises, cravates, chaussures de ville, montres, maroquinerie, soins homme : barbe, rasage, peau). L'onglet « Beauté & soins » devient « Soins » côté masculin (pas de maquillage par défaut). Mêmes règles : composition textile indiquée, liens d'affiliation transparents, « Ma liste ».
- **Leçons et ateliers au choix (pour tout le monde, hommes et femmes)** : une **longue liste** de domaines à choisir librement, une ou plusieurs à la fois : langue des signes, instruments de musique (piano, guitare, violon, flûte, batterie…), chant, cuisine, pâtisserie, ateliers créatifs (dessin, peinture, couture, tricot, poterie, calligraphie…), danse, photographie, écriture, informatique et code, bricolage, jardinage, premiers secours, échecs, langues, prise de parole, etc. Écran `Ateliers` dans l'Académie : choisir (puces par thème, recherche), un pas par jour, progression et rappel, étapes validées par la personne. **Contenus uniquement légaux** : ressources et chaînes officielles ou gratuites, lecteur YouTube officiel ; n'invente ni cours ni identifiants de vidéos (vérifie par recherche). Les leçons d'élégance et de soins gardent leurs catégories ; le maquillage reste proposé par défaut aux femmes (accessible dans « tout voir »).
- **Ne jamais deviner le genre** : seulement ce que la personne a choisi (avec une option « Préférer ne pas préciser » qui garde l'interface neutre et la mascotte au choix : lion ou lionne). Aucune donnée supplémentaire n'est envoyée au serveur pour cela.
- Tests à écrire : bascule complète fr/en, aucune chaîne « lionne » côté masculin ni « lion » côté féminin, prénom par défaut, versets sourcés présents pour chaque étape.

## Offre gratuite et Pro
- Gratuit : 3 habitudes personnalisées, Compagnon limité par jour, **une fiche de lecture par mois au choix** (suggestions du jour, fiches gardées), une séance de coach sur mesure par jour, étapes de base.
- **Believe Pro** (7,99 €/mois, 59,99 €/an) : habitudes illimitées, Compagnon sans limite, toutes les fiches + fiche pour n'importe quel livre (`library-fiche`), coach, etc. Le statut est calculé côté serveur (`refresh_subscription_tier`) à partir de `subscriptions` (stripe / revenuecat / admin).
- La mascotte : prénom choisi par la personne (« Grâce » par défaut pour les femmes ; le prénom de l'utilisateur pour les hommes, voir « Parcours selon le genre »). **Le mot « lionne » n'apparaît jamais** dans l'interface ; le mot « lion » non plus (seulement le prénom). 5 étapes bibliques (Ruth, Marthe et Marie, Débora, la femme vertueuse, Esther), 5 humeurs + 5 émotions. Style kawaii en couleur **uniquement pour la mascotte** ; l'interface garde son style sombre et vibrant.

## Commandes
```bash
npm run dev          # développement
npx tsc --noEmit     # types (application)
npx vitest run       # tests (≈550, dont ≈150 sur les VRAIES migrations Postgres 16 via PGlite)
npm run build        # production
npm run e2e          # parcours dans un vrai Chromium (build d'abord) : 70 parcours
npm run audit        # 182 contrôles statiques et de calcul
npm run contrast     # contrastes WCAG des 3 thèmes
node scripts/a11y-social.cjs   # axe-core sur les écrans sociaux (voir l'en-tête du script pour le build de démonstration)
npx -y deno@2.1.4 check --import-map supabase/functions/import_map.json supabase/functions/*/index.ts
```
**Avant tout commit : tsc, vitest, build, e2e, audit, contrast, deno check doivent passer.** Les tests de base (`supabase/tests/`) utilisent `signUp()` de `pgkit.ts`, qui fait accepter les conditions par défaut (`{ accept: false }` pour tester le refus). `src/testkit.tsx` pose l'accord avant de monter l'application ; `scripts/e2e.mjs` le pose dans chaque contexte.

## Conventions
- Zod partout (réponses serveur, formulaires, contenus JSON). 4 états d'écran : chargement, vide, erreur, hors ligne (`StateView`). Boutons (i) avec feuille du bas (`InfoButton`). Navigation : 4 piliers + la mascotte au centre.
- Accessibilité : WCAG 2.1 AA ; un nom accessible doit **contenir le texte visible** ; ne réutilise pas la classe `.cb` (case des habitudes) pour des libellés : utilise `.chk`.
- Typographie française : espace insécable fine avant `? ! : ;`. Tutoiement dans la mascotte et les écrans récents ; vouvoiement dans les écrans historiques et les pages légales.
- Messages d'erreur sans détail technique ; journaux sans contenu personnel.
- Commits en français, un sujet clair ; pas de PR ni de fusion sans demande explicite de la personne.

## État au 7 décembre 2026
- Lots 1 à 5 livrés et fusionnés dans `main` (PR n°1). La PR n°2 (guide Stripe, pages légales, anglais, accessibilité, textes des stores) est ouverte, puis les travaux « accès, invitations par lien, menu des messages » sont sur la branche `lot-5-social`.
- **Stripe** : une clé a été enregistrée dans l'environnement `Believe-` mais c'est une **clé réelle (live)** : rien n'a été créé. Il faut une **clé de test** (`sk_test_…` ou clé restreinte) ; procédure : `docs/STRIPE.md`.
- **Supabase** : un jeton a été enregistré mais l'API répond « JWT could not be decoded » : ce n'est pas un jeton d'accès valide (il doit commencer par `sbp_`). Sans lui : migrations, 17 fonctions, secrets et `supabase/cron/maintenance.sql` restent à appliquer à la main. L'intégration GitHub de Supabase doit viser `main` et le dossier `supabase`.
- À fournir par la personne : projet Supabase (URL + clé `anon`), `VITE_APP_URL`, identité de l'éditeur (`src/legal.ts`), client OAuth Google, compte Apple Developer, clé Gemini, produits Stripe, compte administratrice (SQL), compte de démonstration pour la revue des stores.

## Coaching IA (accompagnement)
- **Retours vocaux** (`coach-feedback`, JWT requis) : prononciation (Langues, shadowing), éloquence (exercices Académie), improvisation. Panneau `src/features/coach/CoachFeedback.tsx` : accords IA et micro demandés d'abord, enregistrement 60 s max, envoi à la demande, **audio jamais stocké ni journalisé**, jeté après le retour. Pas de note chiffrée ni de jugement d'accent ; un seul exercice suivant. Quotas `coach_feedback` : 3/jour gratuit, 30/jour Pro ; sans compte ou hors service : conseils prêts (`fallbackFeedback`). Modules : `_shared/feedback.ts`.
- **Sport** : catalogue `_shared/exercises.ts` (12 exercices, figures SVG animées `ExerciseFigure`, repères « Comment faire »), adaptation au niveau et à la **tranche d'âge** (18-29, 30-44, 45-59, 60+) via `adapt()` ; case « Adapter à mon âge » (l'âge reste local, seule la tranche part au serveur). Le coach IA ne choisit que des identifiants du catalogue. Pas d'avis médical.
