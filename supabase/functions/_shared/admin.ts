// Back-Office : contrat des actions d'administration (module pur, partagé avec le client et les tests).
import { z } from 'zod'

export const AdminAction = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('set_tier'),
    user_id: z.string().uuid(),
    tier: z.enum(['free', 'pro', 'founder']),
    /** Durée d'un accès Pro offert (jours) ; absent = sans échéance. */
    days: z.number().int().min(1).max(3650).optional(),
  }).strict(),
  z.object({ action: z.literal('suspend'), user_id: z.string().uuid(), suspended: z.boolean() }).strict(),
])
export type AdminAction = z.infer<typeof AdminAction>

export const ADMIN_SUB_ID = (userId: string) => 'admin:' + userId

/** Ban Supabase Auth équivalent à une suspension sans échéance (100 ans) ; « none » lève le ban. */
export const banDuration = (suspended: boolean) => (suspended ? '876000h' : 'none')
