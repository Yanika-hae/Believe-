// POST /library-fiche — Believe Pro : fiche de lecture pour n'importe quel livre ou auteur (JWT requis).
// Une œuvre déjà présente (même clé titre + auteur) est renvoyée sans nouvel appel ; sinon la fiche est préparée par le modèle,
// validée par Zod (sans citations), puis ajoutée à la Bibliothèque pour toutes les abonnées. Quota quotidien et anti-rafale.
import { adminClient, HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { denoEnv, limitFrom } from '../_shared/env.ts'
import { generate } from '../_shared/gemini.ts'
import { consume, isPro, refund, settle } from '../_shared/quota.ts'
import { FICHE_SCHEMA, FICHE_SYSTEM, FicheModel, FicheRequest, lookupKey } from '../_shared/fiche.ts'

serve('POST', async req => {
  const user = await requireUser(req)
  const parsed = FicheRequest.safeParse(await readJson(req, 4 * 1024))
  if (!parsed.success) throw new HttpError(422, 'invalid_payload')
  if (!(await isPro(user.id))) throw new HttpError(403, 'pro_required')
  const { title, author } = parsed.data
  const key = lookupKey(title, author)
  const db = adminClient()

  const found = await db.from('library_books').select('id, title').eq('lookup_key', key).maybeSingle()
  if (found.error) throw new HttpError(503, 'unavailable')
  if (found.data) return json(req, 200, { ok: true, id: found.data.id, title: found.data.title })

  const q = await consume(user.id, 'library_fiche', limitFrom(denoEnv('LIBRARY_FICHE_DAILY'), 15), 3)
  if (!q.allowed) throw new HttpError(429, 'daily_limit')

  const r = await generate({
    system: FICHE_SYSTEM,
    contents: [{ role: 'user', parts: [{ text: 'Livre : « ' + title + ' »\nAuteur : ' + author }] }],
    maxOutputTokens: 1400, temperature: 0.3, jsonSchema: FICHE_SCHEMA,
  }, { apiKey: denoEnv('GEMINI_API_KEY'), primary: denoEnv('GEMINI_MODEL_PRIMARY'), fallback: denoEnv('GEMINI_MODEL_FALLBACK') })
  if (!r.ok) { await refund(q.log_id); throw new HttpError(r.reason === 'config' ? 503 : 502, r.reason === 'config' ? 'not_configured' : 'unavailable') }

  let model: FicheModel
  try { model = FicheModel.parse(JSON.parse(r.text)) } catch { await refund(q.log_id); throw new HttpError(502, 'unavailable') }
  if (!model.known) { await refund(q.log_id); throw new HttpError(404, 'unknown_book') }
  await settle(q.log_id, r.tokens, r.model)

  const row = {
    title: model.title, author: model.author, domain: model.domain, summary: model.summary,
    key_points_json: model.key_points, takeaways_json: model.takeaways, debate_topics_json: model.debate_topics, quotes_json: [],
    current_events_link: model.current_events_link, is_premium: true, origin: 'on_demand', lookup_key: key,
  }
  const ins = await db.from('library_books').upsert(row, { onConflict: 'lookup_key', ignoreDuplicates: true }).select('id, title').maybeSingle()
  if (ins.data) return json(req, 200, { ok: true, id: ins.data.id, title: ins.data.title })
  const again = await db.from('library_books').select('id, title').eq('lookup_key', key).maybeSingle() // créée entre-temps par une autre demande
  if (again.data) return json(req, 200, { ok: true, id: again.data.id, title: again.data.title })
  throw new HttpError(503, 'unavailable')
})
