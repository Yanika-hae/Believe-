// POST /ai-coach — séance de sport personnalisée (JWT requis). Gratuit : 1 séance sur mesure par jour ; Pro : 20.
// Limite atteinte (gratuit) : invitation douce à Believe Pro. Service indisponible : séance de secours prête (degraded = true).
import { HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { denoEnv, limitFrom } from '../_shared/env.ts'
import { generate } from '../_shared/gemini.ts'
import { consume, isPro, refund, settle } from '../_shared/quota.ts'
import { COACH_SCHEMA, COACH_SYSTEM, CoachPlan, CoachRequest, fallbackPlan } from '../_shared/coach.ts'

const LEVEL = { debutante: 'débutante', intermediaire: 'intermédiaire', avancee: 'avancée' }
const PLACE = { maison: 'à la maison, sans matériel', salle: 'en salle de sport', exterieur: 'en extérieur' }

serve('POST', async req => {
  const user = await requireUser(req)
  const p = CoachRequest.safeParse(await readJson(req, 2048))
  if (!p.success) throw new HttpError(422, 'invalid_payload')
  const q = p.data, pro = await isPro(user.id)
  const quota = await consume(user.id, 'ai_coach', pro ? limitFrom(denoEnv('COACH_DAILY_PRO'), 20) : limitFrom(denoEnv('COACH_DAILY_FREE'), 1), 4)
  if (!quota.allowed) {
    if (!pro && quota.reason === 'daily') return json(req, 429, { ok: false, code: 'daily_limit', upgrade: true })
    return json(req, 200, { ok: true, plan: fallbackPlan(q), degraded: true })
  }
  const r = await generate({
    system: COACH_SYSTEM,
    contents: [{ role: 'user', parts: [{ text: `Objectif : ${q.goal}. Niveau : ${LEVEL[q.level]}. Durée : ${q.minutes} minutes. Lieu : ${PLACE[q.place]}.${q.ageBand ? ' Tranche d’âge : ' + q.ageBand + '.' : ''}` }] }],
    maxOutputTokens: 1200, temperature: 0.6, jsonSchema: COACH_SCHEMA,
  }, { apiKey: denoEnv('GEMINI_API_KEY'), primary: denoEnv('GEMINI_MODEL_PRIMARY'), fallback: denoEnv('GEMINI_MODEL_FALLBACK') })
  if (r.ok) {
    try {
      const plan = CoachPlan.parse(JSON.parse(r.text))
      await settle(quota.log_id, r.tokens, r.model)
      return json(req, 200, { ok: true, plan, degraded: false })
    } catch { /* réponse non conforme : séance de secours */ }
  }
  await refund(quota.log_id)
  return json(req, 200, { ok: true, plan: fallbackPlan(q), degraded: true })
})
