-- Tâche planifiée Believe (à exécuter UNE fois dans l'éditeur SQL du projet Supabase, après le déploiement des fonctions).
-- Elle appelle la fonction « maintenance » toutes les heures : purge physique des stories expirées (lignes + fichiers)
-- et gestion des comptes inactifs depuis 3 ans (avertissement 30 jours avant, puis suppression).
-- Prérequis : extensions pg_cron et pg_net activées (Database > Extensions), secret MAINTENANCE_SECRET défini
-- dans les secrets des Edge Functions (supabase secrets set MAINTENANCE_SECRET=…).
-- Le secret est rangé dans Vault : il n'apparaît jamais en clair dans la définition de la tâche.

-- 1) Ranger l'adresse du projet et le secret dans Vault (remplacer les deux valeurs).
SELECT vault.create_secret('https://VOTRE-PROJET.supabase.co', 'believe_project_url');
SELECT vault.create_secret('MEME-VALEUR-QUE-MAINTENANCE_SECRET', 'believe_maintenance_secret');

-- 2) Planifier l'appel horaire (à la minute 7 de chaque heure).
SELECT cron.schedule(
  'believe-maintenance',
  '7 * * * *',
  $$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'believe_project_url') || '/functions/v1/maintenance',
    headers := jsonb_build_object('content-type', 'application/json',
                                  'x-maintenance-key', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'believe_maintenance_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Vérifier : SELECT * FROM cron.job;  Historique : SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 20;
-- Retirer : SELECT cron.unschedule('believe-maintenance');
