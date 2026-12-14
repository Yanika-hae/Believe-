# Believe — Cahier des charges complet

Version du 14 décembre 2026. Ce document rassemble tout ce qui est décidé pour Believe : la vision, les règles, ce qui est déjà construit, ce qui est spécifié mais pas encore codé, et ce qu'il reste à fournir.

## 1. Vision

Believe est une application de croissance personnelle d'éthique chrétienne, ouverte à toutes et tous mais **réservée aux personnes de 18 ans ou plus**. Elle réunit : habitudes, prière, élégance et soins, langues, bibliothèque de fiches de lecture, écoutes (podcasts, louange), sport, communauté, et un Compagnon (mascotte) qui grandit avec la personne.

Supports : PWA Web, applications iOS et Android (Capacitor 6). Langues de l'interface : français (référence) et anglais.

## 2. Règles non négociables

1. Zéro régression, zéro perte de données : `believe:v2` n'est jamais supprimé ni modifié par une migration ; nouveaux champs facultatifs.
2. Zéro secret côté client : `GEMINI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `REVENUECAT_WEBHOOK_SECRET`, `MAINTENANCE_SECRET` restent dans les Edge Functions. Seules les clés publiques `VITE_*` vont dans l'application.
3. RLS sur 100 % des tables ; fonctions `SECURITY DEFINER` avec `search_path` vide qui vérifient `auth.uid()`.
4. Accès réservé aux majeurs ; aucun âge ni date de naissance conservé côté serveur.
5. Aucune donnée bancaire stockée ; webhooks signés et idempotents.
6. Aucun pistage : pas de cookie publicitaire, pas d'IDFA/AAID, pas de SDK publicitaire.
7. Données sensibles (art. 9 RGPD : santé, prières, profil corps et cheveux) : consentement explicite, jamais pré-coché, horodaté, retirable.
8. Toujours présents : suppression de compte, export, « Restaurer mes achats », Signaler et Bloquer sur tout contenu d'autrui.
9. Pas de « généré par IA », « crédits », « prompt » à l'écran : on dit « Compagnon ». La transparence IA est dans les boutons (i) et les pages légales.
10. Aucun contenu protégé copié. Écoutes via le lecteur YouTube officiel (youtube-nocookie). Citations : domaine public, sourcées, jamais fabriquées.
11. L'identité juridique de l'éditeur, les prix, avis et témoignages ne sont jamais inventés (`src/legal.ts` : champs vides = « à renseigner »).
12. Peu de texte à l'écran : un titre, des actions, des icônes ; les explications vont dans les boutons (i).
13. Toute réponse est vérifiable : les échecs sont annoncés avec leur sortie.

## 3. Pile technique

- **Application** : React 18, TypeScript strict, Vite 5 PWA, routage par fragment (`#/4`, `#/amis`, `#/messages/<id>`, `#/legal/<section>`), Tailwind 3.4, icônes Lucide, polices auto-hébergées.
- **État** : `believe:v2` (localStorage + IndexedDB), TanStack Query persisté, Zod partout.
- **i18n** : react-i18next + `tr('texte français')` avec dictionnaire anglais `src/i18n/screens-en.ts`.
- **Backend** : Supabase (PostgreSQL, Auth Google/Apple, Storage privé, Realtime, Edge Functions Deno, `pg_cron`). Migrations 0100 à 0850, idempotentes, jamais renommées.
- **Edge Functions (18)** : sync-onboarding-migration, ai-consult, scanner-analyze, ai-coach, **coach-feedback**, library-fiche, stripe-checkout, stripe-portal, webhooks-stripe, webhooks-revenuecat, account-export, account-delete, affiliate-redirect, referral-claim, admin-users, admin-moderate, maintenance. Modules communs dans `_shared/`.
- **Mobile** : `capacitor.config.ts`, `android/`, `ios/`, couche native à la demande (`src/native/` : biométrie, notifications locales, caméra, Apple Santé / Health Connect). Checklist `docs/STORES.md`, textes `docs/STORES-TEXTES.md`.

## 4. Accès et documents légaux

- Écran d'entrée obligatoire : âge saisi ≥ 18 + quatre cases jamais pré-cochées (CGU et CGV, confidentialité, usage de l'IA, RGPD). Valable sans compte, avec Google, avec Apple.
- Preuve locale `believe:gate` valable seulement si `v === LEGAL_VERSION` ; modifier un document légal = changer `LEGAL_VERSION`, tout le monde réaccepte.
- Moins de 18 ans : rien d'enregistré, verrou de 24 h sur l'appareil.
- Avec compte : `accept_terms` enregistre la preuve (sans âge) ; `has_accepted_terms()` est exigé par toutes les fonctions sociales côté serveur.
- Aucune synchronisation avant l'accord.

## 5. Communauté

- Invitation par lien uniquement : `/?ref=CODE` (amie + 14 jours Pro pour les deux) et `/?defi=CODE` (défi). Une feuille propose « Accepter » après l'écran d'entrée.
- Demandes et nouvelles amies : notifications éphémères (~7 s).
- Messages : tout se fait en maintenant le message (appui long, clic droit, Entrée/Menu) : Copier, Coller, Modifier (15 min), Supprimer, Signaler, Bloquer.
- Stories 24 h, photo réduite sur l'appareil, stockage privé, purge physique. Le blocage ne se contourne pas.
- Modération DSA : décision motivée, notice, voie de contestation, journal d'audit.

## 6. Offre gratuite et Believe Pro

- **Gratuit** : 3 habitudes personnalisées, Compagnon limité par jour, **une fiche de lecture par mois au choix** (suggestions du jour pour aider), une séance de coach sur mesure par jour, 3 retours vocaux du coach par jour, étapes de base.
- **Believe Pro** (7,99 €/mois, 59,99 €/an) : habitudes illimitées, Compagnon sans limite, toutes les fiches + fiche pour n'importe quel livre, coach, 30 retours vocaux par jour.
- Statut calculé côté serveur (`refresh_subscription_tier`) depuis Stripe, RevenueCat ou l'administration.

## 7. La mascotte et les parcours

- Style kawaii en couleur **uniquement pour la mascotte** ; l'interface garde son style sombre et vibrant. Mascotte dynamique : 5 humeurs, 5 émotions, 5 étapes de croissance, corps entier.
- Prénom choisi par la personne. Le mot « lionne » (et « lion ») n'apparaît jamais à l'écran.
- **Parcours féminin (livré)** : « Grâce » par défaut ; 5 étapes bibliques : Ruth, Marthe et Marie, Débora, la femme vertueuse, Esther.
- **Parcours masculin (spécifié, PAS encore codé)** :
  - Si la personne s'identifie comme un homme, toute l'interface s'adapte ; la mascotte est un **lion** (même style kawaii, mêmes humeurs et émotions) dont le prénom par défaut est celui de la personne.
  - **5 étapes pour tout le monde (décision : on reste sur 5)** : Joseph (intégrité), Josué (courage), David (le cœur), Salomon (sagesse), Daniel (fidélité sous pression).
  - **Jésus est présent partout** : ses paroles des Évangiles (Segond 1910, avec référence) éclairent chaque étape, le verset du jour et les paroles de la mascotte. Le type `Stage` reste 0 à 4.
  - Versets : Segond 1910 ou domaine public, toujours référencés ; jamais de verset fabriqué ou paraphrasé.
  - Accords grammaticaux au masculin via un seul point de bascule `gender(S)` et le dictionnaire de `tr()`.
  - Option « Préférer ne pas préciser » : interface neutre, mascotte au choix. Le genre n'est jamais deviné ; aucune donnée supplémentaire envoyée au serveur.
  - **Shop homme** : orienté homme d'affaires (costumes, vestes, chemises, cravates, chaussures de ville, montres, maroquinerie, soins barbe, rasage, peau) ; onglet « Soins » ; composition textile, liens d'affiliation transparents, « Ma liste ».
  - Tests à écrire : bascule fr/en complète, aucune chaîne « lionne » côté masculin ni « lion » côté féminin, prénom par défaut, versets sourcés pour chaque étape.

## 8. Ateliers au choix (spécifié, PAS encore codé)

Pour tout le monde : une longue liste de domaines à choisir librement (langue des signes, instruments, chant, cuisine, pâtisserie, dessin, peinture, couture, poterie, calligraphie, danse, photographie, écriture, code, bricolage, jardinage, premiers secours, échecs, langues, prise de parole…). Écran « Ateliers » dans l'Académie : puces par thème, recherche, un pas par jour, progression, rappel. Contenus uniquement légaux (chaînes officielles ou gratuites, lecteur YouTube officiel) ; aucun cours ni identifiant de vidéo inventé : tout est vérifié.

## 9. Coaching IA — accompagnement (livré)

Objectif : un vrai accompagnement, pas seulement du contenu.

### 9.1 Retours vocaux : prononciation, éloquence, improvisation
- Fonction `coach-feedback` (JWT requis). Le client enregistre jusqu'à 60 s, après avoir obtenu l'accord IA puis l'accord micro (jamais pré-cochés).
- Le retour contient : ce que le Compagnon a entendu, un résumé, 1 à 3 points forts, 1 à 4 axes d'amélioration (point + conseil concret), **un seul exercice suivant**, un encouragement. Pas de note chiffrée, pas de jugement sur l'accent.
- Où : Langues (shadowing, `pronunciation` avec la langue étudiée), exercices d'éloquence (`eloquence`), Improvisation (`improvisation`).
- Vie privée : l'audio n'est ni stocké ni journalisé, jeté après le retour. Quotas : 3/jour gratuit, 30/jour Pro (variables `FEEDBACK_DAILY_FREE`, `FEEDBACK_DAILY_PRO`). Limite de débit courte. Limite atteinte : code `daily_limit` et proposition Pro.
- Sans compte, hors service ou échec du modèle : conseils prêts à l'emploi (`fallbackFeedback`).

### 9.2 Coach sportif illustré
- Catalogue de 12 exercices (`_shared/exercises.ts`) avec figures SVG animées (deux poses en alternance, fixes si mouvement réduit), repères « Comment faire », variantes par niveau (débutante / intermédiaire / avancée) et par tranche d'âge (18-29, 30-44, 45-59, 60+).
- Case « Adapter à mon âge » : seule la tranche d'âge est envoyée ; 60+ reçoit des variantes douces et moins de séries. Le coach IA n'utilise que les identifiants du catalogue (sinon plan de secours local).
- Aucun avis médical ; rappel de prudence dans le (i).

## 10. Sécurité et conformité

- Secrets uniquement dans les Edge Functions et l'environnement Supabase. `.env` jamais commité (`.env.example` liste les noms).
- Tests sur les vraies migrations (PGlite, Postgres 16) : RLS sur toutes les tables, accès aux majeurs, blocage, modération.
- Accessibilité WCAG 2.1 AA : contrastes vérifiés sur 3 thèmes, axe-core sur les écrans sociaux, noms accessibles contenant le texte visible.
- Export et suppression de compte (RGPD), journaux sans contenu personnel, erreurs sans détail technique.

## 11. Qualité — commandes

```bash
npx tsc --noEmit
npx vitest run
npm run build
npm run e2e
npm run audit
npm run contrast
npx -y deno@2.1.4 check --import-map supabase/functions/import_map.json supabase/functions/*/index.ts
```
Tout doit passer avant un commit.

## 12. État et reste à faire

**Livré** : lots 1 à 5, accès adultes, invitations par lien, messagerie par appui long, mascotte en couleur, bibliothèque et fiches, Pro, social, coaching IA vocal et sportif illustré.

**Spécifié mais pas encore codé** : parcours masculin (lion, versets, Jésus partout, accords, shop homme), écran « Ateliers au choix ».

**Bloqué, à fournir par vous** :
- **Stripe** : la clé enregistrée est une clé réelle (live), rien n'a été créé. Fournir une clé de **test** (`sk_test_…` ou restreinte) via le formulaire sécurisé ; ensuite : produit Believe Pro, prix 7,99 €/mois et 59,99 €/an, webhook `…/functions/v1/webhooks-stripe`.
- **Supabase** : le jeton enregistré n'est pas valide (un jeton d'accès valide commence par `sbp_`). Après un nouveau jeton : migrations 0100 à 0850, 18 fonctions, secrets, `supabase/cron/maintenance.sql`.
- Projet Supabase (URL + clé `anon`), `VITE_APP_URL`, identité de l'éditeur dans `src/legal.ts`, client OAuth Google, compte Apple Developer, clé Gemini, compte administratrice, compte de démonstration pour la revue des stores.
- La PR n°2 attend votre feu vert pour être fusionnée.
