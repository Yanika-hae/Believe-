# Référence : version du 29/10/2026 (incomplète)

Copie du dépôt `Yanika-hae/Believe`, envoyé par upload web : GitHub a coupé l'envoi à 100 fichiers.
Cette version ajoute le compte Google, la synchronisation Supabase, les cercles d'amis, le Web Push et le chiffrement de l'état par PIN.

Elle **ne compile pas seule**. Modules importés mais absents : `secret`, `sync`, `vaultops`, `wake`, `webpush`, `SettingsPage`, `testpush`, `testsql`, ainsi que `supabase/schema.sql` et `api/cloud-config.ts`.

Elle sert de référence pour le lot 1 (migration sans perte). L'application qui compile, à la racine, est la version du 23/10 (`mon-app-believe`).
Le projet hôte TanStack Start (`src/routes/index.tsx` → `@/believe/entry`) n'est disponible dans aucun dépôt.
