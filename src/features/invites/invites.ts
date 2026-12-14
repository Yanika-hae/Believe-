// Invitations par lien : un seul geste (ouvrir le lien, puis accepter). Plus aucun code à saisir.
//   amie : <adresse>/?ref=CODE   (le lien personnel : il invite aussi à gagner 14 jours de Believe Pro pour les deux, voir share/referral)
//   défi : <adresse>/?defi=CODE
// Le lien est gardé sur l'appareil jusqu'à ce que la personne ait passé l'écran d'entrée (âge, documents) et, si besoin, se soit connectée.
import { z } from 'zod'
import { CODE_RE, setReferral } from '../share/referral'

const KEY = 'believe:invite'
export interface Invites { friend?: string; challenge?: string }
const Rec = z.object({ friend: z.string().regex(CODE_RE).optional(), challenge: z.string().regex(/^[A-Z0-9]{6}$/).optional() })

export function pendingInvites(): Invites {
  try { const r = Rec.safeParse(JSON.parse(localStorage.getItem(KEY) ?? '{}')); return r.success ? r.data : {} } catch { return {} }
}
function save(i: Invites) { try { if (i.friend || i.challenge) localStorage.setItem(KEY, JSON.stringify(i)); else localStorage.removeItem(KEY) } catch { /* indisponible */ } }
export const clearInvite = (kind: keyof Invites) => { const i = pendingInvites(); delete i[kind]; save(i) }

/** Lit ?ref= et ?defi= (adresse de la page), les garde, puis retire les paramètres de l'adresse visible (le fragment #/… est conservé). */
export function captureInvites(loc: Pick<Location, 'search' | 'pathname' | 'hash'> = location): Invites {
  const q = new URLSearchParams(loc.search), cur = pendingInvites()
  const ref = (q.get('ref') ?? '').trim().toUpperCase(), defi = (q.get('defi') ?? '').trim().toUpperCase()
  if (CODE_RE.test(ref)) { cur.friend = ref; setReferral(ref) } // le même lien vaut invitation d'amie et parrainage
  if (/^[A-Z0-9]{6}$/.test(defi)) cur.challenge = defi
  if (q.has('ref') || q.has('defi')) {
    save(cur)
    try { history.replaceState(null, '', loc.pathname + loc.hash) } catch { /* sans effet */ }
  }
  return cur
}

const base = () => ((import.meta.env.VITE_APP_URL as string | undefined) || location.origin + location.pathname).replace(/\/+$/, '')
export const friendLink = (code: string, b: string = base()) => b.replace(/\/+$/, '') + '/?ref=' + encodeURIComponent(code)
export const challengeLink = (code: string, b: string = base()) => b.replace(/\/+$/, '') + '/?defi=' + encodeURIComponent(code)

/** Partage par le menu du téléphone ; à défaut, le lien est copié. Renvoie le message à afficher. */
export async function shareLink(o: { title: string; text: string; url: string }): Promise<{ ok: boolean; copied: boolean }> {
  try {
    if (typeof navigator.share === 'function') { await navigator.share(o); return { ok: true, copied: false } }
  } catch (e) { if ((e as Error).name === 'AbortError') return { ok: false, copied: false } }
  try { await navigator.clipboard.writeText(o.url); return { ok: true, copied: true } } catch { return { ok: false, copied: false } }
}
