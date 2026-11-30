# Lot 2 (Phase 1B) : Edge Functions, IA, paiements et droits RGPD

Branche : `lot-2-backend`, créée à partir de `lot-1-socle`.

## 1. Fichiers créés ou modifiés

**Base de données**
- `supabase/migrations/20261130000400_billing_quotas.sql` :
  - table `subscriptions`, qui réunit les achats Stripe et RevenueCat ;
  - `refresh_subscription_tier()` : le niveau Pro est **calculé** à partir de tous les abonnements, jamais écrit directement ;
  - `consume_quota()` : réservation atomique d'une unité de quota (verrou, compteur du jour à l'heure de Paris, anti-rafale) ;
  - ces fonctions sont appelables uniquement par le serveur.

**Edge Functions** (toutes validées par Zod, sans secret côté client)

| Fonction | Rôle |
|---|---|
| `ai-consult` | Compagnon Believe, sans limite de thèmes. Gratuit : 5 échanges par jour, réponses condensées. Pro : réponses détaillées. Modèle principal puis modèle de secours (`GEMINI_MODEL_PRIMARY` / `_FALLBACK`). En cas de panne ou d'usage abusif, une **réponse de secours préparée** s'affiche, sans message d'erreur. |
| `scanner-analyze` | Photo d'un repas ou d'une tenue (Gemini, sortie JSON contrainte puis vérifiée) ou code-barres (Open Food Facts). Gratuit : 3 par jour. L'image n'est ni stockée ni journalisée. Une analyse ratée rend l'unité de quota et n'invente jamais de valeurs. |
| `stripe-checkout` | Session Checkout. Les adresses de retour viennent du serveur (`APP_URL`), donc aucune redirection ouverte. Le texte légal de renonciation à la rétractation figure au moment du paiement. |
| `stripe-portal` | Portail client Stripe : résiliation en 3 clics, factures, moyen de paiement. |
| `webhooks-stripe` | Signature HMAC vérifiée sur le corps brut, rejeu refusé au-delà de 5 minutes, idempotence via `stripe_webhook_events`. L'abonnement est relu auprès de Stripe avant d'être enregistré. |
| `webhooks-revenuecat` | Secret d'en-tête comparé à durée constante, idempotence. Gère achat, renouvellement, résiliation (accès conservé jusqu'à la fin de période), expiration, incident de paiement et transfert. Les achats « bac à sable » sont refusés en production. |
| `account-export` | Toutes les données du compte en JSON, plus la liste des fichiers. |
| `account-delete` | Ordre suivi : résiliation des abonnements Web Stripe, suppression physique des fichiers Storage, puis suppression du compte, qui efface toutes les tables en cascade. Si un abonnement App Store ou Google Play existe, la réponse le signale. |
| `affiliate-redirect` | Clic compté, puis redirection 302 vers les seuls domaines de la liste blanche. |

Code partagé : `_shared/gemini.ts`, `companion.ts`, `stripe.ts`, `revenuecat.ts`, `subscriptions.ts`, `quota.ts`, `account.ts` et `env.ts`.

**Client**
- `src/features/billing/` :
  - `purchases.ts` : couche unique, Stripe sur le Web et RevenueCat sur iOS et Android. Aucun lien de paiement Web n'apparaît dans l'application native, conformément aux règles des boutiques.
  - `Paywall.tsx` : paywall doux et contextuel, avec « Restaurer mes achats » et « Plus tard ».
  - `ProCard.tsx`, `useEntitlement.ts` (niveau d'accès lu sur le serveur), `plans.ts`.
- `src/features/auth/DataRightsCard.tsx` : export JSON ou CSV (les formules de tableur sont neutralisées) et « Supprimer mon compte et mes données » avec confirmation.
- `src/features/ai/client.ts` : appels du Compagnon et du scanner, prêts pour l'interface du lot 3.
- `src/Habits.tsx` : la 4e habitude personnalisée en offre gratuite ouvre le paywall. Aucune habitude existante n'est retirée, et rien n'est bloqué hors ligne.
- `src/Profil.tsx`, `src/App.tsx`, `src/ui.tsx`, `src/styles.css` : branchement de ces éléments.
- Dépendances : `@capacitor/core@6.2.4` et `@revenuecat/purchases-capacitor@9.2.2` (la dernière version compatible Capacitor 6).

**Tests**
- `supabase/tests/billing.test.ts` (9), `ai.test.ts` (16), `payments.test.ts` (21), `account.test.ts` (12).
- `src/features/billing/billing.test.tsx` (11), `src/features/ai/client.test.ts` (6).

## 2. Commandes

```bash
npm run typecheck && npm test && npm run check:functions
```
```bash
npm run build && npm run e2e && npm run audit
```

Déploiement, une fois le projet Supabase créé :
```bash
npx supabase db push
```
```bash
npx supabase secrets set --env-file supabase/.env
```
```bash
npx supabase functions deploy
```

## 3. Contrôle sécurité et qualité

| Point | État | Preuve |
|---|---|---|
| RLS sur 100 % des tables (35 avec `subscriptions`) | ✅ | Test et garde-fou de fin de migration |
| Signature Stripe vérifiée cryptographiquement | ✅ | Comparée à une implémentation indépendante (`node:crypto`). Refus : corps modifié, mauvais secret, rejeu, en-tête absent ou mal formé |
| Idempotence des webhooks | ✅ | `stripe_webhook_events`, marqué **après** traitement (un échec est réessayé par le fournisseur) |
| Un achat débloque toutes les plateformes, l'expiration de l'un ne coupe pas l'autre | ✅ | Test iOS actif + Web résilié : Pro conservé |
| Quotas atomiques, sans contournement par le client | ✅ | Les fonctions SQL sont refusées au rôle `authenticated` |
| Aucune clé côté client | ✅ | `GEMINI_API_KEY`, `STRIPE_*` et `REVENUECAT_WEBHOOK_SECRET` ne sont lues que par `Deno.env` |
| Clé Gemini hors de l'URL | ✅ | Elle passe dans l'en-tête `x-goog-api-key` (testé) |
| Aucune donnée bancaire | ✅ | Paiement sur les pages Stripe ou les boutiques |
| Export complet | ✅ | Test qui compare l'export à **toutes** les clés étrangères vers `profiles` |
| Effacement complet | ✅ | Plus aucune ligne de l'utilisateur après suppression ; clics affiliés anonymisés |
| Vocabulaire produit | ✅ | Aucun « crédit », « prompt » ni « généré par IA » dans les réponses de secours ni dans le paywall (testé) |
| Non-régression | ✅ | 380 tests, 70 parcours e2e Chromium sur 70, audit 182 sur 182 |

## 4. Scénario de test manuel (environ 15 minutes, avec Stripe en mode test)

1. **Abonnement Web :** connectez-vous, puis allez dans Profil et cliquez sur « Découvrir Believe Pro ». Choisissez l'offre annuelle et payez avec la carte de test `4242 4242 4242 4242`. Au retour, la carte affiche « Believe Pro est actif » en quelques secondes.
2. **Gestion :** cliquez sur « Gérer mon abonnement », puis résiliez dans le portail Stripe. L'accès reste actif jusqu'à la fin de la période.
3. **Habitudes :** en compte gratuit, ajoutez une 4e habitude personnalisée. Le paywall s'ouvre. Cliquez sur « Plus tard » : rien n'a été perdu.
4. **Compagnon (via le tableau de bord ou curl avec votre JWT) :** le 6e message du jour renvoie `daily_limit`. Videz `GEMINI_MODEL_PRIMARY` : la réponse reste correcte grâce au modèle de secours ou à la réponse préparée.
5. **Export :** dans Profil, Mes données, cliquez sur « Exporter (JSON) ». Le fichier contient vos habitudes, consentements et abonnements.
6. **Suppression :** cliquez sur « Supprimer mon compte et mes données », puis confirmez. Dans Supabase, plus aucune ligne n'existe pour ce compte, le dossier `avatars/<id>` est vide et l'abonnement Stripe de test est résilié.

## 5. Ce qui demande votre intervention

1. **Stripe** (gratuit en mode test) : créez un produit « Believe Pro » avec 2 prix (7,99 € par mois et 59,99 € par an, TTC) et activez le Portail client. Ajoutez ensuite un webhook vers `https://VOTRE_REF.supabase.co/functions/v1/webhooks-stripe`, avec les événements `checkout.session.completed`, `invoice.payment_succeeded`, `invoice.paid` et `customer.subscription.*`. Les clés se déposent dans les secrets Supabase, jamais dans le chat.
2. **Google AI Studio :** créez une clé `GEMINI_API_KEY` sur un projet **avec facturation activée** : c'est la condition pour que Google n'utilise pas les données pour entraîner ses modèles. Fixez un plafond budgétaire avec des alertes à 50, 80 et 95 %. Donnez ensuite les noms de modèles en vigueur à `GEMINI_MODEL_PRIMARY` et `_FALLBACK`.
3. **RevenueCat** (gratuit jusqu'à un certain chiffre d'affaires) : à configurer au lot 5, avec les comptes Apple Developer et Google Play.
4. **Domaines affiliés :** fournissez la liste réelle de vos programmes (Amazon, Awin…) pour `AFFILIATE_ALLOWED_HOSTS`.

## 6. Limites connues

- **Tests sans les vrais services :** rien n'a été testé contre les vrais services Stripe, RevenueCat, Gemini ou Open Food Facts, faute de comptes et de clés. Les échanges sont vérifiés sur des réponses simulées, conformes à leur documentation, et les écritures en base sur PostgreSQL 16.
- **Interface du Compagnon et du scanner :** les écrans existants appellent encore les anciennes fonctions Vercel. Ils passeront sur les nouvelles fonctions (`src/features/ai/client.ts`) avec la refonte visuelle du lot 3.
- **Rétractation sur le Web :** Checkout affiche le texte de renonciation. La case CGV obligatoire s'active (`STRIPE_REQUIRE_TOS=true`) après avoir renseigné l'URL des CGV dans Stripe.
- **Taille du code chargé au démarrage :** 132 ko compressés. Le découpage sera fait au lot 3.
