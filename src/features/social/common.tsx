// Éléments communs du social : écran réservé aux comptes, feuille « Signaler » (DSA), bouton « Bloquer », notices.
import { useState } from 'react'
import { tr } from '../../i18n/tr'
import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { BottomSheet } from '../../components/ui/kit'
import { AccountCard } from '../auth/AccountCard'
import { blockUser, markNoticeRead, myNotices, report, REPORT_REASONS } from './api'

/** Les fonctions sociales demandent un compte : sans compte, rien n'est demandé au serveur. */
export function SignedIn({ account, what, children }: Pick<P, 'account'> & { what: string; children: ReactNode }) {
  if (account?.session) return <>{children}</>
  return account?.available ? <><p className="mut">{what}{tr(' est disponible avec un compte Believe.')}</p><AccountCard account={account} /></> : <p className="mut">{what}{tr(' est disponible avec un compte Believe.')}</p>
}

/** Feuille « Signaler » (stories, messages, profils) : motif au choix, précision facultative, envoi à l'équipe de modération. */
export function ReportSheet({ open, onClose, target, label }: { open: boolean; onClose: () => void; target: { type: 'story' | 'message' | 'user'; id: string }; label: string }) {
  const [why, setWhy] = useState<string>(REPORT_REASONS[0]), [more, setMore] = useState(''), [msg, setMsg] = useState('')
  const send = async () => {
    const sb = getSupabase(); if (!sb) return
    try { await report(sb, target, more.trim() ? why + ' : ' + more.trim().slice(0, 900) : why); setMsg(tr('Merci : ton signalement a été envoyé. Tu recevras une réponse après examen.')) }
    catch { setMsg(tr('Le signalement n’a pas pu être envoyé. Réessaie.')) }
  }
  return (
    <BottomSheet open={open} onClose={() => { setMsg(''); onClose() }} title={tr('Signaler') + ' ' + label}>
      {msg ? <p role="status">{msg}</p> : (
        <>
          <fieldset><legend>{tr('Motif')}</legend>{REPORT_REASONS.map(r => <label key={r} className="chk"><input type="radio" name="why" checked={why === r} onChange={() => setWhy(r)} /> {tr(r)}</label>)}</fieldset>
          <label className="fld">{tr('Précision (facultatif)')}<textarea rows={3} maxLength={900} value={more} onChange={e => setMore(e.target.value)} /></label>
          <p className="mut">{tr('Un membre de l’équipe examine chaque signalement. En cas de danger immédiat, appelle le 112.')}</p>
          <button className="btn" onClick={() => void send()}>{tr('Envoyer le signalement')}</button>
        </>
      )}
    </BottomSheet>
  )
}

export function ReportButton({ target, label }: { target: { type: 'story' | 'message' | 'user'; id: string }; label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="chip" aria-label={tr('Signaler') + ' ' + label} onClick={() => setOpen(true)}>{tr('Signaler')}</button>
      <ReportSheet open={open} onClose={() => setOpen(false)} target={target} label={label} />
    </>
  )
}

export function BlockButton({ userId, name, onDone }: { userId: string; name: string; onDone?: () => void }) {
  const qc = useQueryClient()
  const [ask, setAsk] = useState(false)
  const go = async () => {
    const sb = getSupabase(); if (!sb) return
    await blockUser(sb, userId); setAsk(false)
    await qc.invalidateQueries({ queryKey: ['friends'] }); await qc.invalidateQueries({ queryKey: ['stories'] }); await qc.invalidateQueries({ queryKey: ['conversations'] })
    onDone?.()
  }
  return ask
    ? <span className="row"><button className="chip danger" onClick={() => void go()}>{tr('Confirmer le blocage de')} {name}</button><button className="chip" onClick={() => setAsk(false)}>{tr('Annuler')}</button></span>
    : <button className="chip" aria-label={tr('Bloquer') + ' ' + name} onClick={() => setAsk(true)}>{tr('Bloquer')}</button>
}

/** Décisions de modération et réponses aux signalements (exposé des motifs, voie de contestation). */
export function Notices() {
  const sb = getSupabase()
  const q = useQuery({ queryKey: ['notices'], queryFn: async () => (sb ? myNotices(sb) : []) })
  const unread = (q.data ?? []).filter(n => !n.read_at)
  if (!unread.length) return null
  return (
    <section className="card notices" aria-label={tr('Messages de l’équipe Believe')}>
      {unread.map(n => (
        <div key={n.id} className="notice"><p>{n.body}</p><button className="chip" onClick={() => { if (sb) void markNoticeRead(sb, n.id).then(() => q.refetch()) }}>{tr('J’ai lu')}</button></div>
      ))}
    </section>
  )
}

export const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000))
  return m < 1 ? tr('à l’instant') : m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.round(m / 60) + ' h' : new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}
