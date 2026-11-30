// Coffre des prières masquées : état de déverrouillage en mémoire seulement (jamais enregistré), reverrouillé dès que l'application passe en arrière-plan.
// Web : code PIN de l'application (PBKDF2, tentatives limitées). Mobile (lot 5) : Face ID / Touch ID / empreinte, avec repli sur le PIN.
import { useEffect, useSyncExternalStore } from 'react'
import { hasPin, verifyPin } from '../../pin'
import type { Prayer } from '../../lib'

let unlocked = false
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

export const vaultUnlocked = () => unlocked
export function lockVault() { if (unlocked) { unlocked = false; emit() } }

export type UnlockResult = { ok: true } | { ok: false; reason: 'wrong' | 'blocked'; wait: number; left: number } | { ok: false; reason: 'no_pin' }

/** Déverrouille avec le PIN de l'application ; sans PIN défini, le coffre ne peut pas être protégé (on le dit, on ne prétend rien). */
export async function unlockVault(pin: string): Promise<UnlockResult> {
  if (!hasPin()) return { ok: false, reason: 'no_pin' }
  const r = await verifyPin(pin)
  if (r.ok) { unlocked = true; emit(); return { ok: true } }
  return { ok: false, reason: r.wait > 0 ? 'blocked' : 'wrong', wait: r.wait, left: r.left }
}

/** Mobile : Face ID, Touch ID ou empreinte (le PIN reste toujours possible). */
export async function unlockVaultWithBiometry(): Promise<boolean> {
  const { unlockWithBiometry } = await import('../../native')
  if (await unlockWithBiometry()) { unlocked = true; emit(); return true }
  return false
}

/** Sans PIN : affichage simple sur demande (le masquage protège alors seulement des regards). */
export function revealWithoutPin() { if (!hasPin()) { unlocked = true; emit() } }

export function useVault(): boolean {
  const v = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, vaultUnlocked, vaultUnlocked)
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') lockVault() }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])
  return v
}

// ------------------------------------------------------------------ Filtres du mur
export type Kind = 'all' | 'p' | 'g'
export type Status = 'all' | 'open' | 'answered' | 'vault'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Filtre du mur. Un élément masqué n'est jamais trouvé par son texte tant que le coffre est verrouillé (aucune fuite par la recherche). */
export function filterPrayers(list: readonly Prayer[], f: { q: string; kind: Kind; status: Status }, open: boolean): Prayer[] {
  const q = fold(f.q.trim())
  return list.filter(x => {
    if (f.kind === 'p' && x.k === 'g') return false
    if (f.kind === 'g' && x.k !== 'g') return false
    if (f.status === 'open' && (x.k === 'g' || x.a !== null)) return false
    if (f.status === 'answered' && (x.k === 'g' || x.a === null)) return false
    if (f.status === 'vault' && !x.h) return false
    if (q && (x.h && !open ? true : !fold(x.t).includes(q))) return false
    return true
  })
}
