// Communauté : Jeux & Défis. Défi de 7 jours (une validation par jour) ou quiz à deux (5 questions, mêmes questions pour toutes),
// à rejoindre par code ; classement visible des seules participantes.
import { useState } from 'react'
import { tr } from '../../i18n/tr'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import type { P } from '../../ui'
import { today } from '../../lib'
import { getSupabase } from '../../infra/supabase'
import { InfoButton, StateView } from '../../components/ui/kit'
import { BANK } from '../../quizbank'
import { view } from '../../quiz'
import { challengeBoard, joinChallenge } from './api'
import { SignedIn } from './common'

const Ch = z.object({ id: z.string().uuid(), type: z.enum(['streak_7d', 'quiz_5q']), title: z.string(), join_code: z.string(), config_json: z.object({ ids: z.array(z.string()).optional() }).passthrough(), created_by: z.string().uuid() })
type Ch = z.infer<typeof Ch>
const doneKey = (id: string) => 'believe:ch:' + id
const doneToday = (id: string) => { try { return localStorage.getItem(doneKey(id)) === today() } catch { return false } }

/** Cinq questions tirées de la banque vérifiée (aucune question générée). */
export const pickQuiz = (rand: () => number = Math.random) => [...BANK].sort(() => rand() - 0.5).slice(0, 5).map(q => q.id)

export default function ChallengesPage({ account }: P) {
  return (
    <>
      <div className="ti"><h1>{tr('Jeux & Défis')}</h1>
        <InfoButton topic={tr('Jeux & Défis')}><p>{tr('Lance un défi de 7 jours (prière, marche, lecture…) ou un quiz à deux, puis partage le code avec tes amies. Le classement n’est visible que des participantes.')}</p></InfoButton>
      </div>
      <SignedIn account={account} what={tr('L’espace Jeux & Défis')}><Online uid={account?.session?.user.id ?? ''} /></SignedIn>
    </>
  )
}

function Online({ uid }: { uid: string }) {
  const sb = getSupabase()!
  const qc = useQueryClient()
  const list = useQuery({ queryKey: ['challenges'], queryFn: async () => { const { data, error } = await sb.from('challenges').select('id, type, title, join_code, config_json, created_by').order('created_at', { ascending: false }).limit(50); if (error) throw error; return z.array(Ch).parse(data) } })
  const [title, setTitle] = useState(tr('7 jours de prière')), [code, setCode] = useState(''), [msg, setMsg] = useState<{ t: string; e?: 1 } | null>(null), [open, setOpen] = useState<string | null>(null)
  const create = async (type: Ch['type']) => {
    const t = type === 'quiz_5q' ? tr('Quiz à deux') : title.trim()
    if (t.length < 3) return setMsg({ e: 1, t: tr('Donne un nom au défi.') })
    const { data, error } = await sb.from('challenges').insert({ type, title: t.slice(0, 120), config_json: type === 'quiz_5q' ? { ids: pickQuiz() } : {}, ends_at: new Date(Date.now() + 7 * 86_400_000).toISOString() }).select('id, join_code').single()
    if (error || !data) return setMsg({ e: 1, t: tr('Le défi n’a pas pu être créé.') })
    await sb.from('challenge_participants').insert({ challenge_id: data.id })
    setMsg({ t: tr('Défi créé ! Code à partager :') + ' ' + data.join_code }); setOpen(data.id); void qc.invalidateQueries({ queryKey: ['challenges'] })
  }
  const join = async () => {
    const id = await joinChallenge(sb, code).catch(() => null)
    if (!id) return setMsg({ e: 1, t: tr('Code inconnu, ou défi complet.') })
    setMsg({ t: tr('Tu as rejoint le défi !') }); setCode(''); setOpen(id); void qc.invalidateQueries({ queryKey: ['challenges'] })
  }
  return (
    <>
      {msg && <p className={msg.e ? 'ko' : 'ok'} role="status">{msg.t}</p>}
      <section className="card"><h2>{tr('Lancer un défi')}</h2>
        <label className="fld">{tr('Défi de 7 jours')}<input value={title} maxLength={120} onChange={e => setTitle(e.target.value)} /></label>
        <div className="row"><button className="btn" onClick={() => void create('streak_7d')}>{tr('Lancer le défi de 7 jours')}</button><button className="btn alt" onClick={() => void create('quiz_5q')}>{tr('Lancer un quiz à deux')}</button></div>
      </section>
      <form className="card row" onSubmit={e => { e.preventDefault(); void join() }}>
        <input aria-label={tr('Code du défi')} placeholder={tr('Code du défi')} maxLength={8} value={code} onChange={e => setCode(e.target.value)} style={{ flex: '1 1 140px', width: 'auto' }} />
        <button className="btn alt">{tr('Rejoindre')}</button>
      </form>
      <h2>{tr('Mes défis')}</h2>
      <StateView status={list.isPending ? 'loading' : list.isError ? 'error' : list.data?.length ? 'ready' : 'empty'} empty={tr('Aucun défi pour le moment.')} onRetry={() => void list.refetch()}>
        <ul className="th">{(list.data ?? []).map(c => (
          <li key={c.id} style={{ display: 'block' }}>
            <button className="chip" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>{c.title}</button> <small className="mut">code {c.join_code}</small>
            {open === c.id && <Detail c={c} uid={uid} />}
          </li>
        ))}</ul>
      </StateView>
    </>
  )
}

function Detail({ c, uid }: { c: Ch; uid: string }) {
  const sb = getSupabase()!
  const board = useQuery({ queryKey: ['board', c.id], queryFn: () => challengeBoard(sb, c.id) })
  const mine = (board.data ?? []).find(b => b.me)
  const [ans, setAns] = useState<Record<string, number>>({}), [msg, setMsg] = useState('')
  const setScore = async (score: number, status: 'active' | 'completed') => {
    const { error } = await sb.from('challenge_participants').update({ score, status }).eq('challenge_id', c.id).eq('user_id', uid)
    if (error) return setMsg(tr('Score non enregistré.'))
    void board.refetch()
  }
  const qs = (c.config_json.ids ?? []).map(id => BANK.find(q => q.id === id)).filter((q): q is (typeof BANK)[number] => !!q)
  return (
    <div className="card">
      <ol className="board">{(board.data ?? []).map(b => <li key={b.user_id} className={b.me ? 'me' : ''}>{b.name} · {b.score}{c.type === 'streak_7d' ? tr(' / 7 jours') : ' / 5'}</li>)}</ol>
      {c.type === 'streak_7d' && mine && (doneToday(c.id) || mine.score >= 7
        ? <p className="ok">{mine.score >= 7 ? tr('Défi réussi, bravo !') : tr('Validé pour aujourd’hui. À demain !')}</p>
        : <button className="btn" onClick={() => { try { localStorage.setItem(doneKey(c.id), today()) } catch { /* indisponible */ } void setScore(mine.score + 1, mine.score + 1 >= 7 ? 'completed' : 'active') }}>{tr('J’ai tenu aujourd’hui')}</button>)}
      {c.type === 'quiz_5q' && mine && (mine.status === 'completed' ? <p className="ok">{tr('Ton score :')} {mine.score} / 5.</p> : (
        <form onSubmit={e => { e.preventDefault(); const ok = qs.filter(q => ans[q.id] === q.a).length; void setScore(ok, 'completed') }}>
          {qs.map((q, i) => { const v = view(q); return (
            <fieldset key={q.id}><legend>{i + 1}. {q.q}</legend>{v.order.map(o => <label key={o} className="chk"><input type="radio" name={q.id} checked={ans[q.id] === o} onChange={() => setAns({ ...ans, [q.id]: o })} /> {q.o[o]}</label>)}</fieldset>
          ) })}
          <button className="btn" disabled={Object.keys(ans).length < qs.length}>{tr('Valider mes réponses')}</button>
        </form>
      ))}
      {msg && <p className="ko" role="alert">{msg}</p>}
    </div>
  )
}
