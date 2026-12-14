// Parrainage côté application : le code reçu dans le lien (?ref=CODE) est gardé sur l'appareil jusqu'à la connexion,
// puis envoyé UNE fois à la fonction serveur referral-claim (qui applique toutes les règles). Aucune récompense n'est décidée ici.
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const KEY = 'believe:ref'
export const CODE_RE = /^[A-Z0-9]{6,12}$/
const Result = z.object({ ok: z.boolean(), code: z.string().optional(), days: z.number().int().optional() })
export type ClaimOutcome = { kind: 'rewarded'; days: number } | { kind: 'refused'; code: string } | { kind: 'error' }

/** Lit ?ref=CODE dans l'adresse, le garde sur l'appareil et le retire de l'adresse visible. */
export function captureReferral(loc: Pick<Location, 'search' | 'pathname' | 'hash'> = location): string | null {
  const raw = new URLSearchParams(loc.search).get('ref')
  if (!raw) return pendingReferral()
  const code = raw.trim().toUpperCase()
  if (!CODE_RE.test(code)) return pendingReferral()
  try { localStorage.setItem(KEY, code) } catch { /* stockage indisponible */ }
  try { history.replaceState(null, '', loc.pathname + loc.hash) } catch { /* sans effet */ }
  return code
}
export const setReferral = (code: string) => { try { localStorage.setItem(KEY, code) } catch { /* indisponible */ } }
export const pendingReferral = (): string | null => { try { const v = localStorage.getItem(KEY); return v && CODE_RE.test(v) ? v : null } catch { return null } }
export const clearReferral = () => { try { localStorage.removeItem(KEY) } catch { /* indisponible */ } }

/** Lien d'invitation personnel. */
export const inviteLink = (code: string, base: string = (import.meta.env.VITE_APP_URL as string | undefined) || location.origin + location.pathname): string =>
  base.replace(/\/+$/, '') + '/?ref=' + encodeURIComponent(code)

/** Envoie le code au serveur. Un refus définitif (déjà parrainée, compte ancien, code invalide…) efface le code ; une panne réseau le garde. */
export async function claimReferral(sb: SupabaseClient, code: string): Promise<ClaimOutcome> {
  const { data, error } = await sb.functions.invoke<unknown>('referral-claim', { body: { code } })
  let body: unknown = data
  if (error && 'context' in error && error.context instanceof Response) { try { body = await error.context.json() } catch { body = null } }
  const r = Result.safeParse(body)
  if (!r.success) return { kind: 'error' }
  clearReferral()
  return r.data.ok ? { kind: 'rewarded', days: r.data.days ?? 14 } : { kind: 'refused', code: r.data.code ?? 'refused' }
}
