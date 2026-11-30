// POST /ai-consult — Compagnon Believe (JWT requis). Sans limite de thèmes.
// Gratuit : 5 échanges par jour, réponses condensées ; au-delà, invitation douce à Believe Pro (code daily_limit).
// Pro : réponses détaillées, plafond de sécurité élevé. Usage anormal (rafale, plafond Pro) ou service indisponible :
// réponse de secours préparée, sans message d'erreur (degraded = true).
import { HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { denoEnv, limitFrom } from '../_shared/env.ts'
import { generate } from '../_shared/gemini.ts'
import { blockedReply, companionSystem, ConsultRequest, fallbackReply, type ConsultResponse } from '../_shared/companion.ts'
import { consume, isPro, refund, settle } from '../_shared/quota.ts'

serve('POST', async req => {
  const user = await requireUser(req)
  const parsed = ConsultRequest.safeParse(await readJson(req, 64 * 1024))
  if (!parsed.success) throw new HttpError(422, 'invalid_payload')
  const { message, history, locale } = parsed.data

  const pro = await isPro(user.id)
  const daily = pro ? limitFrom(denoEnv('AI_DAILY_LIMIT_PRO'), 200) : limitFrom(denoEnv('AI_DAILY_LIMIT_FREE'), 5)
  const q = await consume(user.id, 'ai_consult', daily, limitFrom(denoEnv('AI_BURST_PER_MINUTE'), 8))
  const detail = pro ? 'detailed' : 'condensed'

  if (!q.allowed) {
    if (!pro && q.reason === 'daily') {
      const out: ConsultResponse = { ok: false, code: 'daily_limit', upgrade: true }
      return json(req, 429, out)
    }
    const out: ConsultResponse = { ok: true, reply: fallbackReply(message, locale), detail, remaining: q.remaining, degraded: true }
    return json(req, 200, out)
  }

  const r = await generate({
    system: companionSystem({ isPro: pro, locale }),
    contents: [
      ...history.map(h => ({ role: h.role === 'assistant' ? 'model' as const : 'user' as const, parts: [{ text: h.text }] })),
      { role: 'user', parts: [{ text: message }] },
    ],
    maxOutputTokens: pro ? 1200 : 400,
    temperature: 0.7,
  }, { apiKey: denoEnv('GEMINI_API_KEY'), primary: denoEnv('GEMINI_MODEL_PRIMARY'), fallback: denoEnv('GEMINI_MODEL_FALLBACK') })

  if (r.ok) {
    await settle(q.log_id, r.tokens, r.model)
    const out: ConsultResponse = { ok: true, reply: r.text, detail, remaining: q.remaining, degraded: false }
    return json(req, 200, out)
  }
  if (r.reason === 'blocked') {
    await settle(q.log_id, 0, null)
    const out: ConsultResponse = { ok: true, reply: blockedReply(locale), detail, remaining: q.remaining, degraded: false }
    return json(req, 200, out)
  }
  if (r.reason === 'config') console.error('ai_consult_config') // clé ou modèle mal configurés : alerte d'exploitation, sans contenu
  await refund(q.log_id)
  const out: ConsultResponse = { ok: true, reply: fallbackReply(message, locale), detail, remaining: q.remaining === null ? null : q.remaining + 1, degraded: true }
  return json(req, 200, out)
})
