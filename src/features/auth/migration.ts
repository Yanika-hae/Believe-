// Migration des données locales vers le compte en ligne, à la première connexion (et rejouable sans risque : idempotente).
// Garanties : n'efface, ne modifie et ne remplace JAMAIS l'état local ; ne s'exécute que si l'application est déverrouillée.
import type { SupabaseClient } from '@supabase/supabase-js'
import { MigrationResult } from '../../../supabase/functions/_shared/migration.ts'
import type { State } from '../../lib'
import { buildMigrationPayload, type BuildOptions } from './migrationPayload'

/** Marqueur par compte (stockage technique) : date et résumé de la dernière migration réussie. */
export const migratedKey = (uid: string) => 'believe:migrated:' + uid

export type MigrationOutcome =
  | { kind: 'done'; result: MigrationResult; skippedLocally: number }
  | { kind: 'already' }
  | { kind: 'locked' }
  | { kind: 'offline' }
  | { kind: 'error'; code: string }

export function wasMigrated(uid: string): boolean {
  try { return localStorage.getItem(migratedKey(uid)) !== null } catch { return false }
}

export async function runOnboardingMigration(
  sb: SupabaseClient, uid: string, state: Readonly<State>,
  opt: BuildOptions & { locked: boolean; force?: boolean },
): Promise<MigrationOutcome> {
  if (opt.locked) return { kind: 'locked' } // jamais de lecture ni d'envoi tant que l'application est verrouillée
  if (!opt.force && wasMigrated(uid)) return { kind: 'already' }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { kind: 'offline' }

  const { payload, skipped } = buildMigrationPayload(state, opt)
  const { data, error } = await sb.functions.invoke<unknown>('sync-onboarding-migration', { body: payload })
  if (error) {
    const ctx = (error as { context?: { status?: number } }).context
    return ctx?.status === undefined ? { kind: 'offline' } : { kind: 'error', code: 'http_' + ctx.status }
  }
  const parsed = MigrationResult.safeParse(data)
  if (!parsed.success) return { kind: 'error', code: 'bad_response' }
  try {
    localStorage.setItem(migratedKey(uid), JSON.stringify({ at: parsed.data.migrated_at, inserted: parsed.data.inserted }))
  } catch { /* stockage plein : la migration sera rejouée, sans doublon */ }
  return { kind: 'done', result: parsed.data, skippedLocally: skipped }
}
