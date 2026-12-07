// Droits RGPD (export, effacement) et liens affiliés : règles pures, partagées par les Edge Functions et les tests.

/**
 * Toutes les données personnelles exportées (portabilité, art. 20 RGPD) : table et colonne(s) qui désignent l'utilisateur.
 * Un test compare cette liste à TOUTES les clés étrangères vers public.profiles : une nouvelle table personnelle oubliée ici fait échouer les tests.
 */
export const EXPORT_TABLES: readonly { table: string; columns: readonly string[] }[] = [
  { table: 'profiles', columns: ['id'] },
  { table: 'user_consents', columns: ['user_id'] },
  { table: 'user_consent_events', columns: ['user_id'] },
  { table: 'health_profiles', columns: ['user_id'] },
  { table: 'calm_days', columns: ['user_id'] },
  { table: 'habits', columns: ['user_id'] },
  { table: 'habit_logs', columns: ['user_id'] },
  { table: 'prayers_gratitude', columns: ['user_id'] },
  { table: 'steps_logs', columns: ['user_id'] },
  { table: 'work_schedules', columns: ['user_id'] },
  { table: 'workout_sessions', columns: ['user_id'] },
  { table: 'user_media_progress', columns: ['user_id'] },
  { table: 'user_lesson_progress', columns: ['user_id'] },
  { table: 'library_unlocks', columns: ['user_id'] },
  { table: 'subscriptions', columns: ['user_id'] },
  { table: 'stories', columns: ['user_id'] },
  { table: 'friendships', columns: ['requester_id', 'addressee_id', 'blocked_by'] },
  { table: 'conversations', columns: ['created_by'] },
  { table: 'conversation_members', columns: ['user_id'] },
  { table: 'messages', columns: ['sender_id'] },
  { table: 'challenges', columns: ['created_by'] },
  { table: 'challenge_participants', columns: ['user_id'] },
  { table: 'moderation_reports', columns: ['reporter_id'] },
  { table: 'user_notices', columns: ['user_id'] },
  { table: 'terms_acceptances', columns: ['user_id'] },
  { table: 'referrals', columns: ['referrer_id', 'referred_id'] },
  { table: 'affiliate_clicks', columns: ['user_id'] },
  { table: 'ai_usage_logs', columns: ['user_id'] },
]

/** Clés étrangères vers profiles qui ne désignent PAS la personne concernée (rôle d'administrateur) : hors export utilisateur. */
/** moderation_reports.target_user_id : la personne signalée reçoit la décision motivée dans user_notices (exportée) ; le signalement lui-même
 * n'est pas exporté vers elle, pour ne pas révéler l'identité de qui a signalé. */
export const NOT_SUBJECT_COLUMNS: readonly string[] = ['audit_logs.admin_id', 'moderation_reports.reviewed_by', 'moderation_reports.target_user_id']

/** Dossiers de fichiers personnels dans Supabase Storage (« <user_id>/… ») : listés à l'export, supprimés à l'effacement. */
export const USER_BUCKETS = ['avatars', 'stories-media'] as const

export const EXPORT_NOTICE_FR = 'Export Believe : toutes les données de votre compte, au format JSON. Les prières sont chiffrées par votre appareil : leur texte n’est lisible qu’avec votre code dans l’application. Les données jamais envoyées au compte (notes, audios, suivi local) se trouvent dans l’export de l’appareil (Paramètres > Données).'

/** Lien marchand autorisé : https, sans identifiants, hôte égal à un domaine de la liste blanche ou à l'un de ses sous-domaines. */
export function allowedAffiliateUrl(url: string, hosts: readonly string[]): URL | null {
  let u: URL
  try { u = new URL(url) } catch { return null }
  if (u.protocol !== 'https:' || u.username || u.password) return null
  const h = u.hostname.toLowerCase()
  return hosts.some(d => h === d || h.endsWith('.' + d)) ? u : null
}
