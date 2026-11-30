// UUID v5 (RFC 9562, SHA-1 + espace de noms) : le même nom donne toujours le même UUID.
// Sert à convertir les anciens identifiants locaux (« h1 », « t…base36 ») en UUID stables :
// rejouer la migration produit exactement les mêmes clés, donc aucun doublon possible.
// Fonctionne à l'identique dans Deno (Edge Functions), Node 20+ et les navigateurs (Web Crypto).

/** Espace de noms Believe (fixe : le changer créerait des doublons lors d'une nouvelle migration). */
export const BELIEVE_NS = '6f1d8a52-9c3e-4b7a-8e2d-4c9b1a7e3f60'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isUuid = (s: string): boolean => UUID_RE.test(s)

const toBytes = (uuid: string): Uint8Array => {
  if (!isUuid(uuid)) throw new Error('UUID invalide')
  const hex = uuid.replace(/-/g, '')
  const out = new Uint8Array(16)
  for (let i = 0; i < 16; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

const hex = (b: Uint8Array): string => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')

export async function uuidv5(name: string, namespace: string = BELIEVE_NS): Promise<string> {
  const ns = toBytes(namespace)
  const nm = new TextEncoder().encode(name)
  const buf = new Uint8Array(ns.length + nm.length)
  buf.set(ns)
  buf.set(nm, ns.length)
  const h = new Uint8Array(await crypto.subtle.digest('SHA-1', buf)).slice(0, 16)
  h[6] = (h[6] & 0x0f) | 0x50
  h[8] = (h[8] & 0x3f) | 0x80
  const s = hex(h)
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`
}
