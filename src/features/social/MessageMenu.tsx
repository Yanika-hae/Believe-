// Actions sur un message : on MAINTIENT le message (appui long, clic droit ou, au clavier, Entrée / touche Menu) :
// copier, coller, modifier, supprimer (les siens), signaler, bloquer (ceux des autres). Aucun bouton permanent sur les messages.
import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, MouseEvent } from 'react'
import { BottomSheet } from '../../components/ui/kit'
import { tr } from '../../i18n/tr'
import { ReportSheet } from './common'
import type { Message } from './api'

export const EDIT_WINDOW_MS = 15 * 60 * 1000
export const LONG_PRESS_MS = 450

/** Maintien : appui long tactile ou souris, menu contextuel natif (clic droit), clavier. Un mouvement de plus de 10 px annule (défilement). */
export function useLongPress(onLong: () => void, ms = LONG_PRESS_MS) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), from = useRef<{ x: number; y: number } | null>(null), fired = useRef(false)
  const cancel = () => { clearTimeout(timer.current); from.current = null }
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button > 0) return
      from.current = { x: e.clientX, y: e.clientY }; fired.current = false
      timer.current = setTimeout(() => { fired.current = true; try { navigator.vibrate?.(15) } catch { /* indisponible */ } onLong() }, ms)
    },
    onPointerMove: (e: PointerEvent) => { if (from.current && !(Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) <= 10)) cancel() }, // « pas sûr » compte comme un mouvement
    onPointerUp: cancel, onPointerLeave: cancel, onPointerCancel: cancel,
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); cancel(); if (!fired.current) onLong(); fired.current = false },
    onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); onLong() } },
  }
}

export const canEdit = (m: Message, mine: boolean, now = Date.now()) => mine && !m.deleted_at && !m.is_hidden_by_moderation && now - Date.parse(m.created_at) <= EDIT_WINDOW_MS

export function Bubble({ m, mine, who, text, onOpen }: { m: Message; mine: boolean; who: string; text: string; onOpen: (m: Message) => void }) {
  const press = useLongPress(() => onOpen(m))
  return (
    <li className={'msg' + (mine ? ' mine' : '')} tabIndex={0} aria-haspopup="dialog" aria-label={who + ' : ' + text} {...press}>
      <small className="mut">{who}{m.edited_at && !m.deleted_at ? ' · ' + tr('modifié') : ''}</small>
      <p>{m.deleted_at ? <i className="mut">{tr('Message supprimé')}</i> : m.is_hidden_by_moderation ? <i className="mut">{tr('Message retiré par la modération')}</i> : m.content}</p>
    </li>
  )
}

export interface MenuActions { paste: (t: string) => void; edit: (m: Message) => void; remove: (m: Message) => Promise<void>; block: (userId: string) => Promise<void> }

export function MessageMenu({ m, mine, who, onClose, act }: { m: Message | null; mine: boolean; who: string; onClose: () => void; act: MenuActions }) {
  const [note, setNote] = useState(''), [ask, setAsk] = useState<'delete' | 'block' | null>(null), [report, setReport] = useState(false)
  if (!m) return null
  const gone = !!m.deleted_at || m.is_hidden_by_moderation
  const close = () => { setNote(''); setAsk(null); onClose() }
  const copy = async () => { try { await navigator.clipboard.writeText(m.content); setNote(tr('Message copié.')) } catch { setNote(tr('Copie impossible sur cet appareil.')) } }
  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); if (!t) return setNote(tr('Le presse-papiers est vide.')); act.paste(t); close() }
    catch { setNote(tr('Collage impossible ici : maintiens ton doigt dans le champ de saisie, puis touche « Coller ».')) }
  }
  return (
    <>
      <BottomSheet open={!report} onClose={close} title={tr('Message de') + ' ' + who}>
        {!gone && <blockquote className="quote"><p>{m.content.length > 160 ? m.content.slice(0, 160) + '…' : m.content}</p></blockquote>}
        <div className="menu" role="group" aria-label={tr('Actions sur le message')}>
          {!gone && <button className="menu-it" onClick={() => void copy()}>{tr('Copier')}</button>}
          <button className="menu-it" onClick={() => void paste()}>{tr('Coller')}</button>
          {canEdit(m, mine) && <button className="menu-it" onClick={() => { act.edit(m); close() }}>{tr('Modifier')}</button>}
          {mine && !m.deleted_at && (ask === 'delete'
            ? <button className="menu-it danger" onClick={() => void act.remove(m).then(close)}>{tr('Confirmer la suppression')}</button>
            : <button className="menu-it danger" onClick={() => setAsk('delete')}>{tr('Supprimer')}</button>)}
          {!mine && !gone && <button className="menu-it" onClick={() => setReport(true)}>{tr('Signaler')}</button>}
          {!mine && (ask === 'block'
            ? <button className="menu-it danger" onClick={() => void act.block(m.sender_id).then(close)}>{tr('Confirmer le blocage de') + ' ' + who}</button>
            : <button className="menu-it danger" onClick={() => setAsk('block')}>{tr('Bloquer')}</button>)}
        </div>
        {note && <p className="mut" role="status">{note}</p>}
      </BottomSheet>
      <ReportSheet open={report} onClose={() => { setReport(false); close() }} target={{ type: 'message', id: m.id }} label={tr('le message de') + ' ' + who} />
    </>
  )
}
