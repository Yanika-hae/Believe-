# Lot 3 (Phase 1C) : design éditorial, 4 piliers, mascotte, modules cœur, pages légales, Back-Office V1

Branche : `lot-3-ux`, créée à partir de `lot-2-backend`. Captures d'écran mobiles : `docs/captures-lot3/`.

## 1. Ce qui a été fait

**Direction artistique** (révisée à votre demande : proche de l'application actuelle, sans effet « appli IA »)
- **Style « Believe vibrant » :** fond sombre profond (`#0B0D1A`, thème clair chaud `#FBF8F3`), tuiles des piliers en dégradés colorés (ambre, corail, émeraude, océan, rose, indigo), anneaux de progression sur l'accueil, verset du jour en carte héros, boutons arrondis. Le violet et l'or du logo restent les couleurs de marque.
- **Anti « appli IA » :** aucune étoile scintillante ✦, le violet n'est plus la seule couleur, le Compagnon est représenté par le Lion.
- **Lisibilité :** le texte blanc atteint au moins 5:1 sur chaque dégradé, et tous les textes au moins 4,5:1 dans les 3 thèmes (`npm run contrast`).
- **Typographie :** Inter en gras pour les titres (comme l'application actuelle) et Playfair Display pour le verset, toutes deux **auto-hébergées**, donc sans appel à Google Fonts.
- **Icônes et Tailwind :** icônes Lucide au trait fin ; Tailwind CSS est ajouté sans son reset global.
- **Vocabulaire :** « Believe AI » devient « Compagnon Believe », « Généré par IA » devient « Conseil du Compagnon », et les boutons « Envoyer à l’IA » deviennent « Envoyer au Compagnon » (63 occurrences). La transparence exigée par le règlement européen sur l'IA reste assurée, discrètement : bouton (i) sur l'écran du Compagnon, consentements et pages légales.
- **Bouton (i) et feuille du bas :** composant `InfoButton`. Les paragraphes d'aide du mur de prières, des habitudes, du podomètre, du scanner, du shopping et du planning y ont été rangés.
- **Quatre états d'écran :** composant `StateView` (chargement, vide avec le Lion, erreur sans détail technique, hors ligne avec le cache affiché), utilisé par les nouveaux écrans.

**Navigation**
- **Barre du bas :** 4 piliers fixes (Accueil, Académie, Lifestyle, Communauté), avec le balayage tactile entre piliers.
- **Pages des piliers :** elles regroupent les 13 rubriques existantes, dont aucune n'est perdue. Les fonctions des lots 4 et 5 apparaissent avec la mention « Bientôt », sans lien mort.
- **Bouton Lion flottant :** il ouvre le Compagnon. Les actions rapides passent dans l'en-tête.

**Mascotte : la lionne, la reine** (`src/components/ui/Lion.tsx`, `src/features/lioness/`)
- **Le personnage :** lionne kawaii originale (grosse tête, grands yeux verts brillants, nez rose, joues roses, queue à pompon), assise, animée en CSS. Le mouvement réduit est respecté. Les images de référence (Craiyon, Magnific) n'ont **pas** été copiées : elles appartiennent à leurs auteurs.
- **Elle grandit comme une mascotte TikTok :** lionceau, puis jeune lionne (pendentif cœur), lionne (diadème) et reine (couronne qui brille). Ses points d'élan viennent des données réelles : habitudes cochées, journées à 10 000 pas, prières et exaucements, quiz, livres terminés, semaines réussies. Une barre de croissance, avec son bouton (i), s'affiche sur l'accueil, et un moment plein écran « Je grandis grâce à toi ! » marque chaque nouveau palier. Un utilisateur existant démarre directement à son palier, sans fausse célébration.
- **Elle parle comme Duolingo :** elle tutoie, avec un ton chaleureux et un brin espiègle, jamais culpabilisant (ce point est vérifié par un test). L'accueil choisit sa réplique selon la situation : premier jour, retour après 3 jours d'absence, Journée calme, tout fait, nuit, « ta série de N jours t'attend » le soir, puis le matin, l'après-midi ou le soir. Elle intervient aussi par des **bulles éphémères** quand une habitude est cochée ou les 10 000 pas atteints, et **célèbre en plein écran** une journée complète. Toutes les répliques existent en français et en anglais.
- **Présence permanente :** au centre de la barre du bas (bouton du Compagnon, à son palier actuel), en tête de l'accueil et dans les écrans vides.
- **5 humeurs :** elle salue, célèbre (avec confettis), encourage la patte sur le cœur, étudie avec des lunettes et un livre, et dort.

**Internationalisation**
- react-i18next, avec la langue de l'appareil au premier lancement et un choix FR, EN ou « appareil » dans Réglages.
- L'attribut `lang` de la page suit la langue choisie.
- Un test vérifie que le français et l'anglais ont exactement les mêmes clés.

**Modules**

| Module | Livré |
|---|---|
| Habitudes | 2 suggestions selon l'objectif choisi à l'accueil (**nouveaux utilisateurs seulement** : rien n'est retiré à un utilisateur existant). Suggestions réajoutables. **Journée calme** : la série est gelée, ni perdue ni gagnée. **3 rappels par jour** (08 h, 13 h, 20 h) : midi et soir seulement s'il reste des habitudes à faire, rien en Journée calme, texte neutre en mode discret. |
| Prières & Gratitude | **Coffre** : texte masqué et flouté, absent des libellés accessibles et de la recherche tant que le coffre est fermé. Déverrouillage par le code PIN, refermeture automatique quand on quitte l'application. Filtres : recherche sans accents, type, état. |
| Podomètre | Carte sur l'accueil avec saisie en un geste ; l'habitude est validée à 10 000 pas. Historique de 7 jours en gratuit ; historique complet et statistiques mensuelles en Pro. Carte « Habitudes du jour » cochable depuis l'accueil. |
| Espace Pro | Planning de la semaine et ajout rapide (intitulé, jour, heure), qui partage les mêmes tâches et les mêmes rappels que la matrice des priorités. |
| Scanner | Machine à états de la caméra (prompt, requesting, granted, denied, permanently_denied, unavailable). En cas de blocage, un écran guide vers les réglages. Alternatives toujours disponibles : galerie et saisie du code-barres (clé de contrôle vérifiée). Lecture automatique du code-barres quand le navigateur le permet. Résultats : repas (avec ajout au journal), analyse de style, fiche produit Open Food Facts. |
| Recettes & Courses | Fiches recettes (catalogue en ligne) et liste de courses sur l'appareil, sans doublon. Suggestions des enseignes partenaires. |
| Shopping Élégance | Saison du moment par défaut et trois gammes de prix. **Composition textile** toujours affichée (et imposée par la base). Liens affiliés comptés puis redirigés, marqués `sponsored`. Mention d'affiliation exacte. Images servies uniquement depuis le stockage Believe, sans traceur marchand. |
| Pages légales | Mentions LCEN (**champs vides affichés « à renseigner », rien d'inventé**), CGU (DSA, mineurs, licence, contestation), CGV (prix TTC, reconduction, Loi Chatel, rétractation et renonciation, résiliation en 3 clics, médiation), confidentialité (zéro cookie, durées de conservation, sous-traitants, 8 droits, CNIL), affiliation et publicité, transparence IA. Chaque section a une adresse directe (`#/legal/cgv`…). |
| Back-Office `#/admin` | Métriques : inscrits, actifs du jour, Pro, volume d'analyses, jetons, clics affiliés. Utilisateurs : recherche, statut Free, Pro ou Founder, suspension (avec blocage de la connexion). Contenus Shopping : ajout avec téléversement d'image, publication et masquage. **Chaque action est journalisée** (`audit_logs`). |

**Serveur**
- Migration `0500_admin.sql` : statut accordé par un administrateur, traité comme un abonnement (jamais écrasé par un webhook), et `admin_metrics()`, réservée aux administrateurs.
- Edge Function `admin-users`.

**Hors ligne**
- TanStack Query, avec un cache persistant dans IndexedDB (`believe-cache`), lui aussi effacé par « Tout supprimer ».

**Affiliation**
- Domaines autorisés : `amazon.fr`, `awin1.com`, `tradedoubler.com`, `carrefour.fr` et `picard.fr`, à mettre dans `AFFILIATE_ALLOWED_HOSTS`. Ce sont les programmes cités par le cahier des charges, adaptés à l'épicerie et à la mode en France.

## 2. Commandes

```bash
npm install && npm run typecheck && npm test && npm run check:functions
```
```bash
npm run build && npm run e2e && npm run audit && npm run contrast
```
```bash
npx supabase db push && npx supabase functions deploy admin-users
```

Pour devenir administrateur, une seule fois, dans l'éditeur SQL de Supabase :
```sql
UPDATE public.profiles SET role = 'admin' WHERE email = 'votre-adresse@exemple.fr';
```

## 3. Contrôle qualité

| Contrôle | Résultat |
|---|---|
| Tests unitaires, d'interface et SQL | **447 sur 447** |
| Parcours e2e dans Chromium (accessibilité axe dans 3 thèmes) | **70 sur 70** |
| Audit d'origine (deux fuseaux horaires) | **182 sur 182** |
| Contrastes WCAG (3 thèmes) | Conformes |
| TypeScript strict, typage Deno des 11 fonctions | Sans erreur |
| RLS sur 100 % des tables, administration réservée | Tests SQL |
| Zéro cookie, aucun traceur | Polices auto-hébergées, images et liens marchands sans traceur, CSP limitée à Supabase |

## 4. Scénario de test manuel (environ 10 minutes)

1. Navigation privée. Écran 1 de l'accueil : choisissez « Sport ». À la fin de l'accueil, la page Habitudes affiche « 10 000 pas » et « Sport », et les autres habitudes apparaissent dans « Suggestions ».
2. Activez la Journée calme : le Lion passe en repos et la série d'hier est conservée le lendemain.
3. Saisissez 12 000 pas sur l'accueil : l'habitude « 10 000 pas » se coche toute seule.
4. Prières : écrivez une prière, mettez-la « Au coffre ». Le texte se floute. Définissez un code PIN (Profil et données, Confidentialité), puis déverrouillez le coffre et changez d'onglet : il se referme.
5. Ouvrez Lifestyle, puis Scanner. Refusez la caméra : le message « Réessayer » s'affiche et la galerie reste proposée.
6. Ouvrez Réglages et choisissez English : la navigation, les piliers et le Lion passent en anglais.
7. Si vous êtes administrateur, ouvrez `#/admin` : consultez les métriques, ajoutez un article Élégance avec une image, puis vérifiez-le dans Shopping Élégance.

## 5. Limites connues

- **TanStack Router :** il n'a pas été adopté à ce stade. Le routage par fragment (`#/…`) est conservé pour ne casser aucune adresse ni aucun des 70 parcours existants. La bascule est un chantier à part entière, qui demande votre accord.
- **Traduction :** l'infrastructure i18n et la nouvelle interface (navigation, piliers, Lion, états, langue) sont bilingues. Les écrans hérités (environ 10 000 lignes de texte français) **ne sont pas encore traduits** en anglais : il faut les traduire écran par écran.
- **Mascotte :** la lionne est dessinée en code (SVG animé), donc légère et nette à toutes les tailles. Pour un rendu illustré en 3D comme vos références, il faut commander un fichier Rive à un illustrateur (5 humeurs et 4 paliers) ; il remplacera le dessin sans modifier les écrans.
- **Fonctions natives renvoyées au lot 5** (avec la configuration Capacitor iOS et Android) : Face ID, Touch ID et empreinte pour le coffre (le PIN est utilisé sur le Web), lecture native des pas (Apple Santé, Health Connect), notifications locales programmées application fermée, caméra native.
- **Anciens écrans IA :** les écrans existants du Compagnon (`#/3`) et de la photo de repas (`#/8`) utilisent encore les fonctions Vercel. Le nouveau Scanner utilise déjà l'Edge Function. La bascule complète se fera une fois la clé Gemini fournie.
- **Purge automatique après 3 ans d'inactivité :** elle est annoncée dans la politique de confidentialité, mais la tâche planifiée qui la réalise sera écrite au lot 5 (avec `pg_cron`).
- **Recettes :** le catalogue est vide tant qu'aucune recette n'est saisie. Le Back-Office V1 gère les contenus Shopping, comme le prévoit le cahier des charges ; la gestion des recettes est à ajouter.
- **Taille du code chargé au démarrage :** 173 ko compressés (TanStack Query, i18n, Supabase). Un découpage par pilier est possible plus tard.
