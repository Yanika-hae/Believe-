// Scanner : machine à états de l'autorisation caméra et de l'analyse (cahier des charges 2.5).
// prompt → requesting → granted (aperçu) → captured → analyzing → result
//                     ↘ denied (refus ponctuel, on peut redemander) / permanently_denied (bloqué : réglages du système) / unavailable (pas de caméra)
// Dans tous les cas de refus, l'alternative reste immédiate : import depuis la galerie ou saisie manuelle du code-barres.

export type Purpose = 'nutrition' | 'outfit' | 'barcode'
export type CamState = 'prompt' | 'requesting' | 'granted' | 'denied' | 'permanently_denied' | 'unavailable'
export type Phase = 'camera' | 'captured' | 'analyzing' | 'result' | 'failed'

export interface ScanState { cam: CamState; phase: Phase; error: string | null }
export const INITIAL: ScanState = { cam: 'prompt', phase: 'camera', error: null }

export type ScanEvent =
  | { type: 'REQUEST' }
  | { type: 'GRANTED' }
  | { type: 'REFUSED'; permanent: boolean }
  | { type: 'NO_CAMERA' }
  | { type: 'CAPTURED' }
  | { type: 'ANALYZE' }
  | { type: 'DONE' }
  | { type: 'FAILED'; message: string }
  | { type: 'RESET' }

export function scanReducer(s: ScanState, e: ScanEvent): ScanState {
  switch (e.type) {
    case 'REQUEST': return s.cam === 'permanently_denied' || s.cam === 'unavailable' ? s : { ...s, cam: 'requesting', error: null }
    case 'GRANTED': return { ...s, cam: 'granted', error: null }
    case 'REFUSED': return { ...s, cam: e.permanent ? 'permanently_denied' : 'denied' }
    case 'NO_CAMERA': return { ...s, cam: 'unavailable' }
    case 'CAPTURED': return { ...s, phase: 'captured', error: null }
    case 'ANALYZE': return s.phase === 'captured' || s.phase === 'failed' || s.phase === 'camera' ? { ...s, phase: 'analyzing', error: null } : s
    case 'DONE': return s.phase === 'analyzing' ? { ...s, phase: 'result' } : s
    case 'FAILED': return { ...s, phase: 'failed', error: e.message }
    case 'RESET': return { ...s, phase: 'camera', error: null }
  }
}

/** Traduit une erreur de getUserMedia en événement de la machine (le nom d'erreur est normalisé par les navigateurs). */
export function eventForCameraError(name: string, permissionState: PermissionState | null): ScanEvent {
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return { type: 'REFUSED', permanent: permissionState === 'denied' }
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError' || name === 'TypeError') return { type: 'NO_CAMERA' }
  return { type: 'FAILED', message: 'La caméra est utilisée par une autre application ou indisponible. Importez une photo ou réessayez.' }
}

/** État d'autorisation connu sans rien demander (Permissions API, quand le navigateur la fournit). */
export async function cameraPermission(): Promise<PermissionState | null> {
  try {
    const p = await navigator.permissions?.query({ name: 'camera' as PermissionName })
    return p?.state ?? null
  } catch {
    return null
  }
}

/** Code-barres EAN-8, UPC-A (12), EAN-13 ou ITF-14 avec clé de contrôle valide. */
export function validBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false
  const d = code.split('').map(Number), check = d.pop() as number
  const sum = d.reverse().reduce((a, x, i) => a + x * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}

/** Réduit une image à 1280 px au plus et la convertit en JPEG base64 (sans en-tête « data: »), pour rester sous la limite d'envoi. */
export async function toJpegBase64(source: CanvasImageSource & { width?: number; height?: number; videoWidth?: number; videoHeight?: number }, max = 1280): Promise<string | null> {
  const w0 = source.videoWidth || source.width || 0, h0 = source.videoHeight || source.height || 0
  if (!w0 || !h0) return null
  const k = Math.min(1, max / Math.max(w0, h0)), c = document.createElement('canvas')
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k)
  const g = c.getContext('2d')
  if (!g) return null
  g.drawImage(source, 0, 0, c.width, c.height)
  const url = c.toDataURL('image/jpeg', 0.82)
  return url.startsWith('data:image/jpeg;base64,') ? url.slice('data:image/jpeg;base64,'.length) : null
}
