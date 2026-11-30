// Parrainage : contrat de la requête (le code d'une marraine, tel que reçu dans le lien d'invitation).
import { z } from 'zod'

export const ReferralClaim = z.object({ code: z.string().trim().regex(/^[A-Za-z0-9]{6,12}$/) }).strict()
export type ReferralClaim = z.infer<typeof ReferralClaim>
export const ReferralResult = z.object({ ok: z.boolean(), code: z.string().optional(), days: z.number().int().optional(), referrer_rewarded: z.boolean().optional() })
