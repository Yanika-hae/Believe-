// POST /admin-moderate — décision sur un signalement (administrateur) : retirer le contenu (story : fichier effacé), suspendre le compte,
// ou classer sans suite. Exposé des motifs transmis à la personne concernée et réponse à l'auteur du signalement (DSA). Journalisé.
import { adminClient, HttpError, json, readJson, serve } from '../_shared/http.ts'
import { requireAdmin } from '../_shared/guard.ts'
import { banDuration } from '../_shared/admin.ts'
import { decisionNotice, Moderate, reporterNotice } from '../_shared/moderation.ts'

serve('POST', async req => {
  const adminId = await requireAdmin(req)
  const p = Moderate.safeParse(await readJson(req, 8 * 1024))
  if (!p.success) throw new HttpError(422, 'invalid_payload')
  const { report_id, decision, note } = p.data, db = adminClient()
  const { data: r, error } = await db.from('moderation_reports').select('id, reporter_id, target_type, target_id, status').eq('id', report_id).maybeSingle()
  if (error) throw new HttpError(503, 'unavailable')
  if (!r) throw new HttpError(404, 'report_not_found')
  if (r.status !== 'pending') throw new HttpError(409, 'already_reviewed')

  let author: string | null = null
  if (r.target_type === 'story') {
    const { data: s } = await db.from('stories').select('user_id, media_url').eq('id', r.target_id).maybeSingle()
    author = s?.user_id ?? null
    if (s && decision !== 'dismiss') {
      await db.from('stories').update({ is_hidden_by_moderation: true }).eq('id', r.target_id)
      await db.storage.from('stories-media').remove([s.media_url]) // le fichier est effacé physiquement
    }
  } else if (r.target_type === 'message') {
    const { data: m } = await db.from('messages').select('sender_id').eq('id', r.target_id).maybeSingle()
    author = m?.sender_id ?? null
    if (m && decision !== 'dismiss') await db.from('messages').update({ is_hidden_by_moderation: true }).eq('id', r.target_id)
  } else {
    author = r.target_id
  }
  if (decision === 'suspend' && author) {
    if (author === adminId) throw new HttpError(422, 'cannot_suspend_self')
    const { error: se } = await db.from('profiles').update({ is_suspended: true }).eq('id', author)
    if (se) throw new HttpError(503, 'unavailable')
    await db.auth.admin.updateUserById(author, { ban_duration: banDuration(true) })
  }
  const { error: ue } = await db.from('moderation_reports').update({
    status: decision === 'dismiss' ? 'dismissed' : 'action_taken', reviewed_by: adminId, reviewed_at: new Date().toISOString(), decision_note: note, target_user_id: author,
  }).eq('id', report_id)
  if (ue) throw new HttpError(503, 'unavailable')
  const notices = [{ user_id: r.reporter_id, kind: 'report_outcome', body: reporterNotice(decision) }]
  if (author && decision !== 'dismiss') notices.push({ user_id: author, kind: 'moderation_decision', body: decisionNotice(r.target_type, decision, note) })
  await db.from('user_notices').insert(notices)
  await db.from('audit_logs').insert({ admin_id: adminId, action: 'moderation_' + decision, target_table: r.target_type, target_id: r.target_id, metadata_json: { report_id } })
  return json(req, 200, { ok: true })
})
