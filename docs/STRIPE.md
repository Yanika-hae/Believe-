# Configurer Stripe (paiements Web de Believe Pro)

À faire en **mode test** d'abord (interrupteur « Test mode » en haut à droite du tableau de bord Stripe). Aucune clé secrète ne doit être écrite dans le dépôt ni envoyée dans le chat.

## 1. Les deux prix
Dashboard Stripe > **Product catalog** > **Add product** :
- Nom : `Believe Pro`.
- Premier prix : récurrent, mensuel, **7,99 EUR**. Copier son identifiant `price_…` : c'est `STRIPE_PRICE_PRO_MONTHLY`.
- Second prix : récurrent, annuel, **59,99 EUR**. Copier son identifiant : c'est `STRIPE_PRICE_PRO_YEARLY`.
- Choisir « TTC » (taxes incluses) si le choix est proposé.

## 2. Le portail client (résiliation, moyen de paiement)
**Settings > Billing > Customer portal** : activer, autoriser l'annulation de l'abonnement et la mise à jour du moyen de paiement.

## 3. Le webhook
**Developers > Webhooks > Add endpoint** :
- URL : `https://<ref-du-projet>.supabase.co/functions/v1/webhooks-stripe` (le `<ref-du-projet>` est dans l'adresse de ton projet Supabase).
- Événements à cocher : `checkout.session.completed`, `invoice.paid`, `invoice.payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
- Après création, copier le **Signing secret** `whsec_…` : c'est `STRIPE_WEBHOOK_SECRET`.

## 4. Les secrets côté Supabase (jamais côté application)
Supabase > **Edge Functions > Secrets** (ou `supabase secrets set …`) :

| Nom | Valeur |
|---|---|
| `STRIPE_SECRET_KEY` | clé secrète `sk_test_…` (Developers > API keys) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` du webhook |
| `STRIPE_PRICE_PRO_MONTHLY` | `price_…` mensuel |
| `STRIPE_PRICE_PRO_YEARLY` | `price_…` annuel |
| `APP_URL` | adresse publique de l'application (https) |
| `ALLOWED_ORIGINS` | l'adresse de l'application, séparée par des virgules si plusieurs |

Seule la clé **publique** `pk_test_…` va dans `VITE_STRIPE_PUBLISHABLE_KEY`, côté application.

## 5. Tester
1. Connecte-toi dans l'application, ouvre Believe Pro, choisis un plan.
2. Carte de test : `4242 4242 4242 4242`, date future, CVC quelconque.
3. Retour dans l'application : le statut passe à Pro (le webhook est reçu, vérifié par signature, puis traité une seule fois).
4. Dans Stripe, Developers > Webhooks > ton endpoint : les livraisons doivent être en succès (200).
5. Teste la résiliation depuis le portail, puis la suppression du compte (elle résilie l'abonnement Stripe d'abord).

## 6. Passer en production
Refaire les étapes 1 à 4 en mode **Live** (nouveaux `price_…`, nouvelle clé `sk_live_…`, nouveau webhook), puis renseigner les URL des CGV dans Stripe (Settings > Public details) et mettre `STRIPE_REQUIRE_TOS=true`.
