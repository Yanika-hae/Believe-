// POST /coach-feedback — retour de la coach sur un extrait de voix (JWT requis). Gratuit : 3 retours par jour ; Pro : 30.
// L'audio est envoyé au modèle pour analyse puis oublié : rien n'est enregistré ni journalisé. Limite atteinte (gratuit) :
// invitation douce à Believe Pro. Service indisponible : retour de secours prêt (degraded = true), sans prétendre avoir écouté.
import { HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { denoEnv, limitFrom } from '../_shared/env.ts'
import { generate } from '../_shared/gemini.ts'
import { consume, isPro, refund, settle } from '../_shared/quota.ts'
import { FEEDBACK_SCHEMA, FeedbackModel, FeedbackRequest, MAX_AUDIO_B64, fallbackFeedback, feedbackContext, feedbackSystem } from '../_shared/feedback.ts'

serve('POST', async req => {
  const user = await requireUser(req)
  const parsed = FeedbackRequest.safeParse(await readJson(req, MAX_AUDIO_B64 + 4096))
  if (!parsed.success) throw new HttpError(422, 'invalid_payload')
  const r = parsed.data, pro = await isPro(user.id)
  const q = await consume(user.id, 'coach_feedback', pro ? limitFrom(denoEnv('FEEDBACK_DAILY_PRO'), 30) : limitFrom(denoEnv('FEEDBACK_DAILY_FREE'), 3), 4)
  if (!q.allowed) {
    if (!pro && q.reason === 'daily') return json(req, 429, { ok: false, code: 'daily_limit', upgrade: true })
    return json(req, 200, { ok: true, feedback: fallbackFeedback(r.kind, r.locale), degraded: true })
  }
  const g = await generate({
    system: feedbackSystem(r.kind, r.locale),
    contents: [{ role: 'user', parts: [{ text: feedbackContext(r) }, { inlineData: { mimeType: r.audio.mime.split(';')[0], data: r.audio.data } }] }],
    maxOutputTokens: 900, temperature: 0.4, jsonSchema: FEEDBACK_SCHEMA,
  }, { apiKey: denoEnv('GEMINI_API_KEY'), primary: denoEnv('GEMINI_MODEL_PRIMARY'), fallback: denoEnv('GEMINI_MODEL_FALLBACK') })
  if (g.ok) {
    try {
      const feedback = FeedbackModel.parse(JSON.parse(g.text))
      await settle(q.log_id, g.tokens, g.model)
      return json(req, 200, { ok: true, feedback, degraded: false })
    } catch { /* réponse non conforme : retour de secours */ }
  }
  await refund(q.log_id)
  return json(req, 200, { ok: true, feedback: fallbackFeedback(r.kind, r.locale), degraded: true })
})
