// Droits RGPD du compte en ligne : export (JSON et CSV) et suppression définitive du compte, en un geste confirmé.
import { useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getSupabase } from '../../infra/supabase'
import type { Account } from './useAccount'

const ExportResp = z.object({ ok: z.literal(true), format: z.literal('believe-account-export'), exported_at: z.string(), tables: z.record(z.array(z.record(z.unknown()))), files: z.record(z.array(z.string())) }).passthrough()
export type AccountExport = z.infer<typeof ExportResp>

const cell = (v: unknown): string => {
  const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  // Neutralise les formules des tableurs (=, +, -, @) : protection contre l'injection CSV.
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s
  return /[",\n;]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe
}

/** Un seul fichier CSV lisible dans un tableur : une section par table (« ## nom »), puis l'en-tête et les lignes. */
export function exportToCsv(x: Pick<AccountExport, 'tables'>): string {
  const out: string[] = []
  for (const [name, rows] of Object.entries(x.tables)) {
    if (!rows.length) continue
    const cols = [...new Set(rows.flatMap(r => Object.keys(r)))]
    out.push('## ' + name, cols.map(cell).join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(',')), '')
  }
  return out.join('\n')
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function fetchAccountExport(sb: SupabaseClient): Promise<AccountExport | null> {
  const { data, error } = await sb.functions.invoke<unknown>('account-export', { body: {} })
  if (error) return null
  const r = ExportResp.safeParse(data)
  return r.success ? r.data : null
}

export async function deleteAccount(sb: SupabaseClient): Promise<{ ok: true; storeSubscription: boolean } | { ok: false }> {
  const { data, error } = await sb.functions.invoke<unknown>('account-delete', { method: 'DELETE', body: { confirm: 'DELETE_MY_ACCOUNT' } })
  if (error) return { ok: false }
  const r = z.object({ ok: z.literal(true), deleted: z.literal(true), store_subscription_to_cancel: z.boolean() }).safeParse(data)
  return r.success ? { ok: true, storeSubscription: r.data.store_subscription_to_cancel } : { ok: false }
}

export function DataRightsCard({ account, purge }: { account: Account; purge?: () => Promise<boolean> }) {
  const [busy, setBusy] = useState<'json' | 'csv' | 'delete' | null>(null), [msg, setMsg] = useState<{ e?: true; t: string } | null>(null)
  const [ask, setAsk] = useState(false), [wipeDevice, setWipeDevice] = useState(true)
  const sb = getSupabase()
  if (!sb || !account.session) return null

  const exp = async (kind: 'json' | 'csv') => {
    setBusy(kind); setMsg(null)
    const x = await fetchAccountExport(sb)
    setBusy(null)
    if (!x) { setMsg({ e: true, t: 'L’export n’a pas pu être préparé. Vérifiez votre connexion et réessayez.' }); return }
    const day = x.exported_at.slice(0, 10)
    if (kind === 'json') download('believe-compte-' + day + '.json', JSON.stringify(x, null, 2), 'application/json')
    else download('believe-compte-' + day + '.csv', exportToCsv(x), 'text/csv;charset=utf-8')
    setMsg({ t: 'Export téléchargé.' })
  }

  const del = async () => {
    setBusy('delete'); setMsg(null)
    const r = await deleteAccount(sb)
    if (!r.ok) { setBusy(null); setMsg({ e: true, t: 'La suppression n’a pas abouti et rien n’a été effacé. Réessayez dans un instant.' }); return }
    await account.signOut()
    if (wipeDevice && purge) await purge()
    setBusy(null); setAsk(false)
    setMsg({ t: 'Votre compte et ses données ont été supprimés définitivement.' + (r.storeSubscription ? ' Pensez à résilier votre abonnement dans les réglages de l’App Store ou de Google Play : il ne peut pas être arrêté depuis Believe.' : '') })
  }

  return (
    <div className="card">
      <h2>Mes données</h2>
      <div className="row">
        <button className="btn alt" disabled={!!busy} onClick={() => void exp('json')}>{busy === 'json' ? 'Préparation…' : 'Exporter mes données (JSON)'}</button>
        <button className="btn alt" disabled={!!busy} onClick={() => void exp('csv')}>{busy === 'csv' ? 'Préparation…' : 'Exporter (CSV)'}</button>
      </div>
      {!ask ? (
        <button className="btn danger" disabled={!!busy} onClick={() => setAsk(true)}>Supprimer mon compte et mes données</button>
      ) : (
        <div role="alertdialog" aria-labelledby="del-t" className="card">
          <h3 id="del-t">Supprimer définitivement votre compte ?</h3>
          <p>Toutes les données de votre compte (habitudes, prières, santé, messages, fichiers) seront effacées. Un abonnement Web sera résilié. Cette action est irréversible.</p>
          {purge && <label className="chk"><input type="checkbox" checked={wipeDevice} onChange={e => setWipeDevice(e.target.checked)} /> <span>Effacer aussi les données de cet appareil</span></label>}
          <div className="row">
            <button className="btn danger" disabled={!!busy} onClick={() => void del()}>{busy === 'delete' ? 'Suppression…' : 'Supprimer définitivement'}</button>
            <button className="btn alt" disabled={!!busy} onClick={() => setAsk(false)}>Annuler</button>
          </div>
        </div>
      )}
      {msg && <p className={msg.e ? 'err' : 'ok'} role={msg.e ? 'alert' : 'status'}>{msg.t}</p>}
    </div>
  )
}
