// Outils HTTP communs aux Edge Functions : CORS restreint aux origines déclarées, réponses JSON, authentification JWT.
// Aucune donnée personnelle ni secret n'est jamais écrit dans les journaux.
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'

const env = (k: string): string => {
  const v = Deno.env.get(k)
  if (!v) throw new Error('Variable serveur manquante : ' + k)
  return v
}

const allowedOrigins = (): string[] => (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map(s => s.trim()).filter(Boolean)

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const h: Record<string, string> = {
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, GET, DELETE, OPTIONS',
    'access-control-max-age': '86400',
    vary: 'Origin',
  }
  if (allowedOrigins().includes(origin)) h['access-control-allow-origin'] = origin
  return h
}

export const json = (req: Request, status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  })

/** Erreur destinée au client : code stable (traduit par l'application) et statut HTTP, jamais de détail technique. */
export class HttpError extends Error {
  constructor(public status: number, public code: string) { super(code) }
}

let admin: SupabaseClient | null = null
/** Client service_role (contourne RLS) : à n'utiliser qu'avec un user_id vérifié côté serveur. */
export function adminClient(): SupabaseClient {
  admin ??= createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } })
  return admin
}

/** Vérifie le JWT Supabase de la requête et renvoie l'utilisateur ; refuse les comptes suspendus. */
export async function requireUser(req: Request): Promise<User> {
  const auth = req.headers.get('authorization') ?? ''
  const m = /^Bearer\s+(.+)$/i.exec(auth)
  if (!m) throw new HttpError(401, 'auth_required')
  const { data, error } = await adminClient().auth.getUser(m[1])
  if (error || !data.user) throw new HttpError(401, 'auth_invalid')
  const { data: p, error: pe } = await adminClient().from('profiles').select('is_suspended').eq('id', data.user.id).maybeSingle()
  if (pe) throw new HttpError(503, 'unavailable')
  if (p?.is_suspended) throw new HttpError(403, 'account_suspended')
  return data.user
}

/** Lit un corps JSON en refusant les corps trop volumineux (avant analyse). */
export async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  const len = Number(req.headers.get('content-length') ?? '0')
  if (len > maxBytes) throw new HttpError(413, 'payload_too_large')
  const text = await req.text()
  if (new TextEncoder().encode(text).length > maxBytes) throw new HttpError(413, 'payload_too_large')
  try { return JSON.parse(text) } catch { throw new HttpError(400, 'invalid_json') }
}

/** Point d'entrée commun : OPTIONS (CORS), méthode autorisée, gestion uniforme des erreurs. */
export function serve(method: 'POST' | 'GET' | 'DELETE', handler: (req: Request) => Promise<Response>): void {
  Deno.serve(async req => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) })
    if (req.method !== method) return json(req, 405, { ok: false, code: 'method_not_allowed' })
    try {
      return await handler(req)
    } catch (e) {
      if (e instanceof HttpError) return json(req, e.status, { ok: false, code: e.code })
      console.error('edge_error', e instanceof Error ? e.name : 'unknown')
      return json(req, 500, { ok: false, code: 'server_error' })
    }
  })
}
