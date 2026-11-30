// POST /account-export — portabilité RGPD : toutes les données du compte en JSON structuré (JWT requis).
// Les lignes sont lues avec le client serveur mais TOUJOURS filtrées sur l'identifiant vérifié de l'utilisateur.
import { adminClient, HttpError, json, requireUser, serve } from '../_shared/http.ts'
import { EXPORT_NOTICE_FR, EXPORT_TABLES, USER_BUCKETS } from '../_shared/account.ts'

const PAGE = 1000, MAX_ROWS = 100_000

async function rowsOf(table: string, columns: readonly string[], uid: string): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = []
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const q = adminClient().from(table).select('*').or(columns.map(c => `${c}.eq.${uid}`).join(',')).range(from, from + PAGE - 1)
    const { data, error } = await q
    if (error) throw new HttpError(503, 'export_failed')
    out.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }
  return out
}

async function filesOf(bucket: string, uid: string): Promise<string[]> {
  const names: string[] = []
  for (let offset = 0; offset < 10_000; offset += 1000) {
    const { data, error } = await adminClient().storage.from(bucket).list(uid, { limit: 1000, offset })
    if (error) throw new HttpError(503, 'export_failed')
    names.push(...(data ?? []).map(f => uid + '/' + f.name))
    if (!data || data.length < 1000) break
  }
  return names
}

serve('POST', async req => {
  const user = await requireUser(req)
  const tables: Record<string, Record<string, unknown>[]> = {}
  for (const t of EXPORT_TABLES) tables[t.table] = await rowsOf(t.table, t.columns, user.id)
  const files: Record<string, string[]> = {}
  for (const b of USER_BUCKETS) files[b] = await filesOf(b, user.id)
  return json(req, 200, {
    ok: true,
    format: 'believe-account-export',
    version: 1,
    exported_at: new Date().toISOString(),
    user_id: user.id,
    notice: EXPORT_NOTICE_FR,
    tables,
    files,
  })
})
