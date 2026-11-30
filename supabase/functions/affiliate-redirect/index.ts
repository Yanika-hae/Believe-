// GET /affiliate-redirect?item=<uuid> — enregistre le clic puis redirige (302) vers le marchand partenaire. Authentification facultative.
// Sécurité : seuls les articles actifs de la base sont redirigés, et seulement vers un domaine de la liste blanche (aucune redirection ouverte).
// Aucun cookie, aucun traceur : seul le clic (article, marchand, et l'utilisateur s'il est connecté) est compté.
import { adminClient, corsHeaders, HttpError, json, serve } from '../_shared/http.ts'
import { denoEnv, listFrom } from '../_shared/env.ts'
import { allowedAffiliateUrl } from '../_shared/account.ts'
import { isUuid } from '../_shared/uuidv5.ts'

async function optionalUserId(req: Request): Promise<string | null> {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') ?? '')
  if (!m) return null
  const { data } = await adminClient().auth.getUser(m[1])
  return data.user?.id ?? null
}

serve('GET', async req => {
  const item = new URL(req.url).searchParams.get('item') ?? ''
  if (!isUuid(item)) throw new HttpError(400, 'invalid_item')
  const { data, error } = await adminClient().from('shopping_items').select('id, affiliate_url, merchant_name, is_active').eq('id', item).maybeSingle()
  if (error) throw new HttpError(503, 'unavailable')
  if (!data || !data.is_active) throw new HttpError(404, 'item_not_found')
  const target = allowedAffiliateUrl(String(data.affiliate_url), listFrom(denoEnv('AFFILIATE_ALLOWED_HOSTS')))
  if (!target) {
    console.error('affiliate_host_not_allowed')
    throw new HttpError(404, 'item_not_found')
  }
  await adminClient().from('affiliate_clicks').insert({ user_id: await optionalUserId(req), shopping_item_id: data.id, merchant_name: data.merchant_name })
  if ((req.headers.get('accept') ?? '').includes('application/json')) return json(req, 200, { ok: true, url: target.toString() })
  return new Response(null, { status: 302, headers: { ...corsHeaders(req), location: target.toString(), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
})
