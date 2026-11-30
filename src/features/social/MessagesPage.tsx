// Communauté : Messagerie. Conversations privées et groupes entre amies, en temps réel (Supabase Realtime, filtré par la RLS).
// Chaque message reçu peut être signalé ; l'autrice peut supprimer le sien ; la personne peut être bloquée.
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { InfoButton, StateView } from '../../components/ui/kit'
import { createGroup, deleteMessage, messagesOf, myConversations, myFriends, namesOf, sendMessage } from './api'
import { ago, BlockButton, ReportButton, SignedIn } from './common'

export default function MessagesPage({ account, sub }: P) {
  return (
    <>
      <div className="ti"><h1>Messagerie</h1>
        <InfoButton topic="Messagerie"><p>Des conversations privées ou en groupe, uniquement entre amies. Les messages sont protégés pendant le transport et stockés de façon sécurisée ; ils ne sont lisibles que par les membres de la conversation.</p><p>Tu peux signaler un message, supprimer les tiens et bloquer une personne.</p></InfoButton>
      </div>
      <SignedIn account={account} what="La messagerie">{sub ? <Thread id={sub} uid={account?.session?.user.id ?? ''} /> : <Inbox />}</SignedIn>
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
    catch { setErr('Choisis un nom et au moins une amie.') }
  }
  const mates = (friends.data ?? []).filter(f => f.status === 'accepted')
  return (
    <>
      <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : q.data?.length ? 'ready' : 'empty'} empty={<>Aucune conversation. Va dans <a href="#/amis">Amis & Stories</a> et touche « Écrire ».</>} onRetry={() => void q.refetch()}>
        <ul className="th">{(q.data ?? []).map(c => (
          <li key={c.conversation_id}><a className="conv" href={'#/messages/' + c.conversation_id}><b>{c.title ?? 'Conversation'}</b>{c.is_group ? ' · groupe' : ''}<br /><small className="mut">{c.last_text ?? 'Nouvelle conversation'} · {ago(c.last_at)}</small></a></li>
        ))}</ul>
      </StateView>
      {mates.length > 0 && (!open ? <button className="btn alt" onClick={() => setOpen(true)}>Créer un groupe</button> : (
        <section className="card"><h2>Nouveau groupe</h2>
          <label className="fld">Nom du groupe<input value={name} maxLength={80} onChange={e => setName(e.target.value)} /></label>
          <fieldset><legend>Amies</legend>{mates.map(f => <label key={f.user_id} className="cb"><input type="checkbox" checked={pick.includes(f.user_id)} onChange={e => setPick(e.target.checked ? [...pick, f.user_id] : pick.filter(x => x !== f.user_id))} /> {f.name}</label>)}</fieldset>
          <button className="btn" onClick={() => void make()}>Créer</button>{err && <p className="ko" role="alert">{err}</p>}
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
  const send = async () => {
    if (!text.trim()) return
    try { await sendMessage(sb, id, text); setText(''); setErr(''); await qc.invalidateQueries({ queryKey: ['messages', id] }) }
    catch { setErr('Message non envoyé. Si tu as été bloquée, la conversation est fermée.') }
  }
  const info = (conv.data ?? []).find(c => c.conversation_id === id)
  return (
    <>
      <p><a href="#/messages">← Toutes les conversations</a></p>
      <h2>{info?.title ?? 'Conversation'}</h2>
      {info && !info.is_group && info.other_id && <div className="row"><ReportButton target={{ type: 'user', id: info.other_id }} label={info.title ?? 'cette personne'} /><BlockButton userId={info.other_id} name={info.title ?? 'cette personne'} onDone={() => { location.hash = '#/messages' }} /></div>}
      <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : q.data?.length ? 'ready' : 'empty'} empty="Écris le premier message." onRetry={() => void q.refetch()}>
        <ol className="thread" aria-label="Messages">{(q.data ?? []).map(m => {
          const mine = m.sender_id === uid, who = mine ? 'Moi' : names.data?.[m.sender_id] ?? 'Membre'
          return (
            <li key={m.id} className={'msg' + (mine ? ' mine' : '')}>
              <small className="mut">{who} · {ago(m.created_at)}</small>
              <p>{m.deleted_at ? <i className="mut">Message supprimé</i> : m.is_hidden_by_moderation ? <i className="mut">Message retiré par la modération</i> : m.content}</p>
              {!m.deleted_at && (mine ? <button className="chip" onClick={() => void deleteMessage(sb, m.id).then(() => q.refetch())}>Supprimer</button> : <ReportButton target={{ type: 'message', id: m.id }} label={'le message de ' + who} />)}
            </li>
          )
        })}</ol>
      </StateView>
      <div ref={end} />
      <form className="row composer" onSubmit={e => { e.preventDefault(); void send() }}>
        <textarea aria-label="Ton message" rows={2} maxLength={4000} value={text} onChange={e => setText(e.target.value)} style={{ flex: '1 1 200px', width: 'auto' }} />
        <button className="btn">Envoyer</button>
      </form>
      {err && <p className="ko" role="alert">{err}</p>}
    </>
  )
}
