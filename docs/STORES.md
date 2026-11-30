# Publier Believe sur l'App Store et Google Play

Les projets natifs sont prêts dans `ios/` et `android/` (Capacitor 6). La compilation demande un Mac avec Xcode pour iOS, et Android Studio pour Android.

## Commandes
```bash
npm run build
```
```bash
npx cap sync
```
```bash
npx cap open ios
```
```bash
npx cap open android
```

## iOS (App Store Connect)
- [ ] Compte Apple Developer (99 € par an), puis création de l'app avec l'identifiant `app.believe.mobile`.
- [ ] Dans Xcode, onglet Signing & Capabilities, ajouter :
  - [ ] HealthKit (lecture des pas) ;
  - [ ] Sign in with Apple ;
  - [ ] Push Notifications, seulement si des notifications serveur sont ajoutées un jour (les rappels actuels sont locaux).
- [ ] Glisser `ios/App/App/PrivacyInfo.xcprivacy` dans le projet Xcode (cible App).
- [ ] Ajouter l'icône 1024 × 1024 et l'écran de lancement (Assets.xcassets).
- [ ] Achats intégrés : produits mensuel et annuel dans App Store Connect, reliés à RevenueCat (clé `VITE_REVENUECAT_IOS_KEY`).
- [ ] « Restaurer mes achats » est présent (écran Believe Pro).
- [ ] Remplir l'App Privacy dans App Store Connect, en cohérence avec le manifeste :
  - données liées au compte : e-mail, activité physique, photos et contenus publiés, achats ;
  - aucun pistage.
- [ ] Contenus générés par les utilisatrices : signaler, bloquer, modération sous 24 h et règles publiées (CGU) sont en place. Les indiquer dans les notes de revue (règle 1.2).
- [ ] La suppression de compte est faite dans l'app (Paramètres > Données). La mentionner aussi dans les notes de revue (règle 5.1.1(v)).
- [ ] Préparer un compte de démonstration pour l'équipe de revue.
- [ ] Préparer les captures d'écran 6,7 pouces et 6,5 pouces, puis la description.

## Android (Google Play Console)
- [ ] Compte développeur Google Play (25 $, une seule fois), puis création de l'app `app.believe.mobile`.
- [ ] Générer la clé de signature et activer Play App Signing.
- [ ] Remplir le formulaire Health Connect : seule la permission `READ_STEPS` est demandée, en lecture seule, pour l'objectif de pas.
- [ ] Remplir la section Sécurité des données, avec les mêmes données que pour iOS : aucune donnée partagée avec des tiers à des fins publicitaires, chiffrement en transit, suppression possible.
- [ ] Remplir la déclaration sur l'identifiant publicitaire : « Non » (la permission AD_ID est retirée du manifeste).
- [ ] Remplir le questionnaire de classification du contenu (fonctions sociales : oui, avec modération).
- [ ] Abonnements Google Play reliés à RevenueCat (clé `VITE_REVENUECAT_ANDROID_KEY`).
- [ ] Ajouter l'icône adaptative et l'icône de notification `ic_stat_believe`, à créer dans `android/app/src/main/res/drawable`.
- [ ] Faire un test fermé avec au moins 12 testeurs pendant 14 jours : c'est obligatoire pour les nouveaux comptes personnels.

## Avant chaque version
- [ ] Lancer `npm run build`, `npx vitest run`, `npm run e2e` et `npm run audit`.
- [ ] Lancer `npx cap sync`, puis faire un essai sur un vrai téléphone de chaque plateforme pour vérifier :
  - la biométrie ;
  - les rappels, application fermée ;
  - l'import des pas ;
  - la caméra ;
  - un achat test en bac à sable ;
  - la restauration des achats ;
  - la suppression de compte.
