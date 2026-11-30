// Synchronisation (au mieux) de la progression de l'Académie avec le compte en ligne : la progression locale fait foi, l'envoi peut échouer sans rien perdre.
import { getSupabase } from '../../infra/supabase'

export async function syncLessonProgress(uid: string | null, type: 'elegance' | 'language' | 'vocabulary', lessonId: string, completedAt: string, extra: { language_code?: string; cefr_level?: string; next_unlock_at?: string } = {}): Promise<boolean> {
  const sb = getSupabase()
  if (!sb || !uid) return false
  const { error } = await sb.from('user_lesson_progress').upsert({ user_id: uid, lesson_type: type, lesson_id: lessonId, status: 'completed', completed_at: completedAt, ...extra }, { onConflict: 'user_id,lesson_type,lesson_id' })
  return !error
}
