// Communauté : Messagerie. Conversations privées et groupes entre amies, en temps réel (Supabase Realtime, filtré par la RLS).
// Chaque message reçu peut être signalé ; l'autrice peut supprimer le sien ; la personne peut être bloquée.
import { useEffect, useRef, useState } from 'react'
import { tr } from '../../i18n/tr'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { InfoButton, StateView } from '../../components/ui/kit'
import { blockUser, createGroup, deleteMessage, editMessage, messagesOf, myConversations, myFriends, namesOf, sendMessage, type Message } from './api'
import { Bubble, MessageMenu, type MenuActions } from './MessageMenu'
import { ago, SignedIn } from './common'

export default function MessagesPage({ account, sub }: P) {
  return (
    <>
      <div className="ti"><h1>{tr('Messagerie')}</h1>
        <InfoButton topic={tr('Messagerie')}><p>{tr('Des conversations privées ou en groupe, uniquement entre amies. Les messages sont protégés pendant le transport et stockés de façon sécurisée ; ils ne sont lisibles que par les membres de la conversation.')}</p><p>{tr('Tu peux signaler un message, supprimer les tiens et bloquer une personne.')}</p></InfoButton>
      </div>
      <SignedIn account={account} what={tr('La messagerie')}>{sub ? <Thread id={sub} uid={account?.session?.user.id ?? ''} /> : <Inbox />}</SignedIn>
    </>
  )
}

function Inbox() {
  const sb = getSupabase()!
  const q = useQuery({ queryKey: ['conversations'], queryFn: () => myConversations(sb), refetchInterval: 30_000 })
  const friends = useQuery({ queryKey: ['friends'], queryFn: () => myFriends(sb) })
  const [name, setName] = useState(''), [pick, setPick] = useState<string[]>([]), [open, setOpen] = useState(false), [err, setErr] = useState('')
  const make = async () => {
    try { const id = await createGroup(sb, name.trim(), pick); location.hash = '#/messages/' + id }
    catch { setErr(tr('Choisis un nom et au moins une amie.')) }
  }
  const mates = (friends.data ?? []).filter(f => f.status === 'accepted')
  return (
    <>
      <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : q.data?.length ? 'ready' : 'empty'} empty={<>{tr('Aucune conversation. Va dans')} <a href="#/amis">{tr('Amis & Stories')}</a> {tr('et touche « Écrire ».')}</>} onRetry={() => void q.refetch()}>
        <ul className="th">{(q.data ?? []).map(c => (
          <li key={c.conversation_id}><a className="conv" href={'#/messages/' + c.conversation_id}><b>{c.title ?? tr('Conversation')}</b>{c.is_group ? tr(' · groupe') : ''}<br /><small className="mut">{c.last_text ?? tr('Nouvelle conversation')} · {ago(c.last_at)}</small></a></li>
        ))}</ul>
      </StateView>
      {mates.length > 0 && (!open ? <button className="btn alt" onClick={() => setOpen(true)}>{tr('Créer un groupe')}</button> : (
        <section className="card"><h2>{tr('Nouveau groupe')}</h2>
          <label className="fld">{tr('Nom du groupe')}<input value={name} maxLength={80} onChange={e => setName(e.target.value)} /></label>
          <fieldset><legend>{tr('Amies')}</legend>{mates.map(f => <label key={f.user_id} className="chk"><input type="checkbox" checked={pick.includes(f.user_id)} onChange={e => setPick(e.target.checked ? [...pick, f.user_id] : pick.filter(x => x !== f.user_id))} /> {f.name}</label>)}</fieldset>
          <button className="btn" onClick={() => void make()}>{tr('Créer')}</button>{err && <p className="ko" role="alert">{err}</p>}
        </section>
      ))}
    </>
  )
}

function Thread({ id, uid }: { id: string; uid: string }) {
  const sb = getSupabase()!
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['messages', id], queryFn: () => messagesOf(sb, id) })
  const names = useQuery({ queryKey: ['names', id], queryFn: () => namesOf(sb, id) })
  const conv = useQuery({ queryKey: ['conversations'], queryFn: () => myConversations(sb) })
  const [text, setText] = useState(''), [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { // temps réel : nouveaux messages et suppressions
    const ch = sb.channel('conv-' + id).on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + id }, () => { void qc.invalidateQueries({ queryKey: ['messages', id] }) }).subscribe()
    return () => { void sb.removeChannel(ch) }
  }, [id])
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }) }, [q.data?.length])
  const [menu, setMenu] = useState<Message | null>(null), [editing, setEditing] = useState<Message | null>(null)
  const send = async () => {
    if (!text.trim()) return
    try {
      if (editing) await editMessage(sb, editing.id, text); else await sendMessage(sb, id, text)
      setText(''); setErr(''); setEditing(null); await qc.invalidateQueries({ queryKey: ['messages', id] })
    } catch { setErr(editing ? tr('Modification impossible : un message se modifie dans les 15 minutes.') : tr('Message non envoyé. Si tu as été bloquée, la conversation est fermée.')) }
  }
  const act: MenuActions = {
    paste: t => setText(x => (x ? x + ' ' : '') + t),
    edit: m => { setEditing(m); setText(m.content) },
    remove: async m => { await deleteMessage(sb, m.id); await q.refetch() },
    block: async u => { await blockUser(sb, u); await qc.invalidateQueries({ queryKey: ['conversations'] }); await qc.invalidateQueries({ queryKey: ['friends'] }); location.hash = '#/messages' },
  }
  const info = (conv.data ?? []).find(c => c.conversation_id === id)
  return (
    <>
      <p><a href="#/messages">{tr('← Toutes les conversations')}</a></p>
      <h2>{info?.title ?? tr('Conversation')}</h2>
      <p className="mut"><small>{tr('Maintiens un message pour le copier, le modifier, le supprimer, le signaler ou bloquer la personne.')}</small></p>
      <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : q.data?.length ? 'ready' : 'empty'} empty={tr('Écris le premier message.')} onRetry={() => void q.refetch()}>
        <ol className="thread" aria-label="Messages">{(q.data ?? []).map(m => {
          const mine = m.sender_id === uid, who = mine ? tr('Moi') : names.data?.[m.sender_id] ?? tr('Membre')
          return <Bubble key={m.id} m={m} mine={mine} who={who} text={m.deleted_at ? tr('Message supprimé') : m.is_hidden_by_moderation ? tr('Message retiré par la modération') : m.content} onOpen={setMenu} />
        })}</ol>
      </StateView>
      <div ref={end} />
      {editing && <p className="mut" role="status">{tr('Modification du message')} <button type="button" className="chip" onClick={() => { setEditing(null); setText('') }}>{tr('Annuler')}</button></p>}
      <form className="row composer" onSubmit={e => { e.preventDefault(); void send() }}>
        <textarea aria-label={tr('Ton message')} rows={2} maxLength={4000} value={text} onChange={e => setText(e.target.value)} style={{ flex: '1 1 200px', width: 'auto' }} />
        <button className="btn">{editing ? tr('Enregistrer') : tr('Envoyer')}</button>
      </form>
      {err && <p className="ko" role="alert">{err}</p>}
      <MessageMenu m={menu} mine={menu?.sender_id === uid} who={menu ? (menu.sender_id === uid ? tr('Moi') : names.data?.[menu.sender_id] ?? tr('Membre')) : ''} onClose={() => setMenu(null)} act={act} />
    </>
  )
}
