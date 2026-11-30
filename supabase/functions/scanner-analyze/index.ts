// POST /scanner-analyze — analyse d'une photo (repas ou tenue) ou d'un code-barres (JWT requis).
// Gratuit : 3 analyses par jour ; Pro : plafond élevé. L'image n'est ni stockée ni journalisée : elle traverse le serveur puis est oubliée.
// Pas de réponse inventée ici : une analyse indisponible est signalée (et l'unité de quota rendue), jamais remplacée par de fausses valeurs.
import { HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { denoEnv, limitFrom } from '../_shared/env.ts'
import { generate } from '../_shared/gemini.ts'
import { NUTRITION_SCHEMA, NutritionAnalysis, OUTFIT_SCHEMA, OutfitAnalysis, productFromOff, ScanRequest, scanSystem, type ScanResponse } from '../_shared/companion.ts'
import { consume, isPro, refund, settle } from '../_shared/quota.ts'

const MAX_BODY = 6 * 1024 * 1024

async function lookupBarcode(code: string): Promise<ScanResponse | null> {
  let res: Response
  try {
    res = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=product_name,brands,nutriscore_grade,nutriments', {
      headers: { 'user-agent': 'Believe/1.0 (application mobile)' },
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return null
  }
  if (res.status === 404) return { ok: false, code: 'product_not_found' }
  if (!res.ok) return null
  let body: unknown
  try { body = await res.json() } catch { return null }
  const p = productFromOff(body)
  return p ? { ok: true, remaining: null, result: { type: 'product', data: p } } : { ok: false, code: 'product_not_found' }
}

serve('POST', async req => {
  const user = await requireUser(req)
  const parsed = ScanRequest.safeParse(await readJson(req, MAX_BODY))
  if (!parsed.success) throw new HttpError(422, 'invalid_payload')
  const body = parsed.data

  const pro = await isPro(user.id)
  const daily = pro ? limitFrom(denoEnv('SCANNER_DAILY_LIMIT_PRO'), 100) : limitFrom(denoEnv('SCANNER_DAILY_LIMIT_FREE'), 3)
  const q = await consume(user.id, 'scanner', daily, limitFrom(denoEnv('SCANNER_BURST_PER_MINUTE'), 6))
  if (!q.allowed) {
    const out: ScanResponse = q.reason === 'daily' && !pro ? { ok: false, code: 'daily_limit', upgrade: true } : { ok: false, code: 'slow_down' }
    return json(req, 429, out)
  }

  if (body.kind === 'barcode') {
    const r = await lookupBarcode(body.code)
    if (!r || !r.ok) {
      await refund(q.log_id)
      return json(req, r ? 404 : 503, r ?? { ok: false, code: 'analysis_unavailable' })
    }
    await settle(q.log_id, 0, 'openfoodfacts')
    return json(req, 200, { ...r, remaining: q.remaining })
  }

  const schema = body.purpose === 'nutrition' ? NUTRITION_SCHEMA : OUTFIT_SCHEMA
  const g = await generate({
    system: scanSystem(body.purpose, body.locale),
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: body.image.mimeType, data: body.image.data } }, { text: body.purpose === 'nutrition' ? 'Analyse ce repas.' : 'Analyse cette tenue.' }] }],
    maxOutputTokens: 1200,
    temperature: 0.2,
    jsonSchema: schema,
  }, { apiKey: denoEnv('GEMINI_API_KEY'), primary: denoEnv('GEMINI_MODEL_PRIMARY'), fallback: denoEnv('GEMINI_MODEL_FALLBACK'), timeoutMs: 40_000 })

  if (!g.ok) {
    await refund(q.log_id)
    return json(req, g.reason === 'blocked' ? 422 : 503, { ok: false, code: g.reason === 'blocked' ? 'image_refused' : 'analysis_unavailable' })
  }
  let data: unknown
  try { data = JSON.parse(g.text) } catch { data = null }
  const checked = body.purpose === 'nutrition' ? NutritionAnalysis.safeParse(data) : OutfitAnalysis.safeParse(data)
  if (!checked.success) {
    await refund(q.log_id)
    return json(req, 503, { ok: false, code: 'analysis_unavailable' })
  }
  await settle(q.log_id, g.tokens, g.model)
  const out: ScanResponse = body.purpose === 'nutrition'
    ? { ok: true, remaining: q.remaining, result: { type: 'nutrition', data: NutritionAnalysis.parse(checked.data) } }
    : { ok: true, remaining: q.remaining, result: { type: 'outfit', data: OutfitAnalysis.parse(checked.data) } }
  return json(req, 200, out)
})
