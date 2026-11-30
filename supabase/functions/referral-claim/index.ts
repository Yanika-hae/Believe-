// POST /referral-claim — la filleule (JWT vérifié) valide le code de sa marraine : 14 jours Pro pour les deux.
// Toutes les règles (auto-parrainage, compte récent, une seule fois, plafond) sont appliquées atomiquement par claim_referral().
import { adminClient, HttpError, json, readJson, requireUser, serve } from '../_shared/http.ts'
import { ReferralClaim, ReferralResult } from '../_shared/referral.ts'

serve('POST', async req => {
  const user = await requireUser(req)
  const body = ReferralClaim.safeParse(await readJson(req, 1024))
  if (!body.success) throw new HttpError(400, 'invalid_code')
  const { data, error } = await adminClient().rpc('claim_referral', { p_referred: user.id, p_code: body.data.code })
  if (error) throw new HttpError(503, 'unavailable')
  const r = ReferralResult.parse(data)
  return json(req, r.ok ? 200 : 409, r)
})
