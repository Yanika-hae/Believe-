// Appel de l'API Google Gemini depuis le serveur uniquement (la clé n'existe jamais côté client).
// Modèle principal puis modèle de secours (GEMINI_MODEL_PRIMARY / GEMINI_MODEL_FALLBACK), délai maximal, aucune journalisation de contenu.
// La clé est envoyée dans l'en-tête x-goog-api-key (jamais dans l'adresse, qui peut finir dans des journaux intermédiaires).
import { z } from 'zod'

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } }
export interface GeminiTurn { role: 'user' | 'model'; parts: GeminiPart[] }

export interface GeminiRequest {
  system: string
  contents: GeminiTurn[]
  maxOutputTokens: number
  temperature?: number
  /** Réponse JSON contrainte par un schéma (sous-ensemble OpenAPI accepté par Gemini). */
  jsonSchema?: Record<string, unknown>
}

export type GeminiOutcome =
  | { ok: true; text: string; model: string; tokens: number }
  | { ok: false; reason: 'blocked' | 'unavailable' | 'config' }

export interface GeminiOptions {
  apiKey: string | undefined
  primary: string | undefined
  fallback?: string | undefined
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/'
const MODEL_RE = /^[a-z0-9][a-z0-9.-]{1,80}$/

const Resp = z.object({
  candidates: z.array(z.object({
    content: z.object({ parts: z.array(z.object({ text: z.string().optional() }).passthrough()).optional() }).passthrough().optional(),
    finishReason: z.string().optional(),
  }).passthrough()).optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).passthrough().optional(),
  usageMetadata: z.object({ totalTokenCount: z.number().optional() }).passthrough().optional(),
}).passthrough()

type Attempt = GeminiOutcome | { ok: false; reason: 'retry' }

/** Analyse une réponse de generateContent (exportée pour les tests). */
export function readResponse(json: unknown, model: string): GeminiOutcome {
  const r = Resp.safeParse(json)
  if (!r.success) return { ok: false, reason: 'unavailable' }
  if (r.data.promptFeedback?.blockReason) return { ok: false, reason: 'blocked' }
  const c = r.data.candidates?.[0]
  if (!c) return { ok: false, reason: 'unavailable' }
  if (c.finishReason && ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(c.finishReason)) return { ok: false, reason: 'blocked' }
  const text = (c.content?.parts ?? []).map(p => p.text ?? '').join('').trim()
  if (!text) return { ok: false, reason: 'unavailable' }
  return { ok: true, text, model, tokens: Math.max(0, Math.round(r.data.usageMetadata?.totalTokenCount ?? 0)) }
}

async function attempt(model: string, req: GeminiRequest, o: Required<Pick<GeminiOptions, 'timeoutMs'>> & { apiKey: string; fetchImpl: typeof fetch }): Promise<Attempt> {
  const body = {
    systemInstruction: { parts: [{ text: req.system }] },
    contents: req.contents,
    generationConfig: {
      maxOutputTokens: req.maxOutputTokens,
      temperature: req.temperature ?? 0.7,
      ...(req.jsonSchema ? { responseMimeType: 'application/json', responseSchema: req.jsonSchema } : {}),
    },
  }
  let res: Response
  try {
    res = await o.fetchImpl(ENDPOINT + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': o.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(o.timeoutMs),
    })
  } catch {
    return { ok: false, reason: 'retry' } // réseau ou délai dépassé
  }
  // Modèle retiré (404), surcharge (429, 5xx), délai côté Google (408) : on essaie le modèle de secours.
  if (res.status === 404 || res.status === 408 || res.status === 429 || res.status >= 500) return { ok: false, reason: 'retry' }
  if (res.status === 401 || res.status === 403) return { ok: false, reason: 'config' }
  if (!res.ok) return { ok: false, reason: 'unavailable' }
  let json: unknown
  try { json = await res.json() } catch { return { ok: false, reason: 'retry' } }
  return readResponse(json, model)
}

export async function generate(req: GeminiRequest, opt: GeminiOptions): Promise<GeminiOutcome> {
  const models = [opt.primary, opt.fallback].filter((m, i, a): m is string => !!m && MODEL_RE.test(m) && a.indexOf(m) === i)
  if (!opt.apiKey || models.length === 0) return { ok: false, reason: 'config' }
  const o = { apiKey: opt.apiKey, fetchImpl: opt.fetchImpl ?? fetch, timeoutMs: opt.timeoutMs ?? 25_000 }
  let last: GeminiOutcome = { ok: false, reason: 'unavailable' }
  for (const m of models) {
    const r = await attempt(m, req, o)
    if (r.ok || r.reason === 'blocked') return r
    last = r.reason === 'retry' ? { ok: false, reason: 'unavailable' } : r
    if (r.reason === 'config') return r
  }
  return last
}
