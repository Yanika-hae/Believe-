// Accès à Believe : réservé aux personnes de 18 ans ou plus ayant accepté quatre documents (CGU et CGV, politique de confidentialité,
// usage de l'intelligence artificielle, traitement des données personnelles RGPD). Valable avec ou sans compte Google ou Apple.
// Module pur : la preuve est gardée sur l'appareil (clé technique « believe:gate », effacée par « Tout supprimer ») et, avec un compte,
// enregistrée aussi côté serveur (fonction accept_terms). Aucun âge ni date de naissance n'est conservé : seulement « majeur : oui ».
import { z } from 'zod'
import { LEGAL_VERSION } from '../../legal'

export const GATE_KEY = 'believe:gate'
export const MINOR_KEY = 'believe:minor'
export const MIN_AGE = 18
/** Verrou après une déclaration de minorité : 24 heures sur l'appareil (empêche d'essayer d'autres âges à la suite). */
export const MINOR_LOCK_MS = 24 * 60 * 60 * 1000

export const DOC_IDS = ['cgu_cgv', 'confidentialite', 'ia', 'rgpd'] as const
export type DocId = (typeof DOC_IDS)[number]

const Rec = z.object({ v: z.string().min(1).max(40), at: z.string(), adult: z.literal(true), docs: z.array(z.string()), synced: z.boolean().default(false) })
export type GateRecord = z.infer<typeof Rec>

const store = (): Storage | null => { try { return localStorage } catch { return null } }

function rawRecord(): GateRecord | null {
  try { const r = Rec.safeParse(JSON.parse(store()?.getItem(GATE_KEY) ?? 'null')); return r.success ? r.data : null } catch { return null }
}
/** Accord valide : version courante des documents, quatre documents, majorité confirmée. */
export function readGate(): GateRecord | null {
  const r = rawRecord()
  return r && r.v === LEGAL_VERSION && DOC_IDS.every(d => r.docs.includes(d)) ? r : null
}
/** Vrai si un accord existe pour une ancienne version des documents (message « nos conditions ont changé »). */
export const gateOutdated = (): boolean => { const r = rawRecord(); return !!r && r.v !== LEGAL_VERSION }
export function writeGate(synced = false, now: Date = new Date()): GateRecord {
  const rec: GateRecord = { v: LEGAL_VERSION, at: now.toISOString(), adult: true, docs: [...DOC_IDS], synced }
  try { store()?.setItem(GATE_KEY, JSON.stringify(rec)) } catch { /* stockage indisponible : l'accord vaut pour cette session */ }
  return rec
}
export function markSynced(): GateRecord | null {
  const r = readGate(); if (!r) return null
  const n = { ...r, synced: true }
  try { store()?.setItem(GATE_KEY, JSON.stringify(n)) } catch { /* sans effet */ }
  return n
}

/** Âge saisi : entier de 1 à 120, sinon null. Les espaces et un éventuel « ans » sont tolérés. */
export function parseAge(raw: string): number | null {
  const t = raw.trim().replace(/\s*ans?$/i, '')
  if (!/^\d{1,3}$/.test(t)) return null
  const n = Number(t)
  return n >= 1 && n <= 120 ? n : null
}
export type AgeVerdict = 'adult' | 'minor' | 'invalid'
export const ageVerdict = (raw: string): AgeVerdict => { const n = parseAge(raw); return n === null ? 'invalid' : n >= MIN_AGE ? 'adult' : 'minor' }

export function lockMinor(now = Date.now()): void { try { store()?.setItem(MINOR_KEY, String(now)) } catch { /* sans effet */ } }
/** Millisecondes restantes du verrou « moins de 18 ans » (0 si aucun). Un verrou périmé est effacé. */
export function minorLockLeft(now = Date.now()): number {
  const t = Number(store()?.getItem(MINOR_KEY) ?? 0)
  if (!t) return 0
  const left = t + MINOR_LOCK_MS - now
  if (left <= 0) { try { store()?.removeItem(MINOR_KEY) } catch { /* sans effet */ } return 0 }
  return left
}
