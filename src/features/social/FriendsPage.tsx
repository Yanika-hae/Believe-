// Communauté : Amis & Stories. Code ami à partager, demandes reçues, liste d'amies (écrire, stories visibles ou non, bloquer),
// stories de 24 h (photo réduite sur l'appareil, dossier privé, adresse temporaire), avec Signaler et Bloquer sur chaque story.
import { useRef, useState } from 'react'
import { tr } from '../../i18n/tr'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { BottomSheet, InfoButton, StateView } from '../../components/ui/kit'
import { getCloudProfile } from '../auth/profile'
import { acceptFriend, deleteStory, myFriends, postStory, removeFriend, requestFriend, setStoryVisibility, shrinkImage, startConversation, storyFeed, storyUrl, type Story } from './api'
import { ago, BlockButton, Notices, ReportButton, SignedIn } from './common'

const REQ_MSG = { requested: tr('Demande envoyée.'), accepted: tr('Vous êtes maintenant amies !'), already_friends: tr('Vous êtes déjà amies.'), already_requested: tr('Demande déjà envoyée.'), not_found: tr('Ce code ne correspond à aucun compte.') } as const

export default function FriendsPage({ account }: P) {
  return (
    <>
      <div className="ti"><h1>{tr('Amis & Stories')}</h1>
        <InfoButton topic={tr('Amis & Stories')}><p>{tr('Ajoute une amie avec son code ami. Tes stories sont visibles 24 heures par tes amies seulement, puis effacées définitivement (fichier compris).')}</p><p>{tr('Sur chaque story ou message, tu peux signaler un contenu ou bloquer une personne.')}</p></InfoButton>
      </div>
      <SignedIn account={account} what={tr('L’espace Amis & Stories')}><Online uid={account?.session?.user.id ?? ''} /></SignedIn>
    </>
  )
}

function Online({ uid }: { uid: string }) {
  const sb = getSupabase()!
  const qc = useQueryClient()
  const me = useQuery({ queryKey: ['profile', uid], queryFn: () => getCloudProfile(sb, uid) })
  const friends = useQuery({ queryKey: ['friends'], queryFn: () => myFriends(sb) })
  const stories = useQuery({ queryKey: ['stories'], queryFn: () => storyFeed(sb), refetchInterval: 60_000 })
  const [code, setCode] = useState(''), [msg, setMsg] = useState<{ t: string; e?: 1 } | null>(null), [busy, setBusy] = useState(false), [view, setView] = useState<Story | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['friends'] }); void qc.invalidateQueries({ queryKey: ['stories'] }) }
  const add = async () => {
    if (!/^[A-Za-z0-9]{6,12}$/.test(code.trim())) return setMsg({ e: 1, t: tr('Un code ami compte 6 à 12 lettres ou chiffres.') })
    try { setMsg({ t: REQ_MSG[await requestFriend(sb, code)] }); setCode(''); refresh() } catch { setMsg({ e: 1, t: tr('La demande n’a pas pu être envoyée.') }) }
  }
  const publish = async (f: File | undefined) => {
    if (!f) return
    setBusy(true); setMsg(null)
    try {
      const video = f.type.startsWith('video/')
      if (video && f.size > 15 * 1024 * 1024) throw new Error('size')
      await postStory(sb, uid, video ? f : await shrinkImage(f), video ? 'video' : 'image')
      setMsg({ t: tr('Story publiée pour 24 heures.') }); refresh()
    } catch (e) { setMsg({ e: 1, t: (e as Error).message === 'size' ? tr('Vidéo trop lourde (15 Mo au plus).') : tr('La story n’a pas pu être publiée.') }) }
    finally { setBusy(false); if (file.current) file.current.value = '' }
  }
  const list = friends.data ?? [], accepted = list.filter(f => f.status === 'accepted'), incoming = list.filter(f => f.status === 'pending' && f.incoming), outgoing = list.filter(f => f.status === 'pending' && !f.incoming), blocked = list.filter(f => f.status === 'blocked')
  const byUser = new Map<string, Story[]>()
  for (const s of stories.data ?? []) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s])
  return (
    <>
      <Notices />
      <section aria-label="Stories" className="stories-row">
        <button className="story-add" onClick={() => file.current?.click()} disabled={busy} aria-busy={busy}><span aria-hidden="true">＋</span>{busy ? tr('Envoi…') : tr('Ma story')}</button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" hidden onChange={e => void publish(e.target.files?.[0])} />
        {[...byUser.values()].map(ss => <button key={ss[0].user_id} className={'story-ring' + (ss[0].mine ? ' mine' : '')} onClick={() => setView(ss[0])} aria-label={tr('Voir la story de') + ' ' + (ss[0].mine ? tr('Moi') : ss[0].name)}><span aria-hidden="true" data-i={ss[0].name.slice(0, 1)} /><small>{ss[0].mine ? tr('Moi') : ss[0].name}</small></button>)}
      </section>
      {msg && <p className={msg.e ? 'ko' : 'ok'} role="status">{msg.t}</p>}
      <section className="card" aria-labelledby="code-h">
        <h2 id="code-h">{tr('Ajouter une amie')}</h2>
        <p>{tr('Ton code ami :')} <b className="code">{me.data?.referral_code ?? '…'}</b></p>
        <form className="row" onSubmit={e => { e.preventDefault(); void add() }}>
          <input aria-label={tr('Code ami de ton amie')} placeholder={tr('Code ami')} value={code} maxLength={12} onChange={e => setCode(e.target.value)} style={{ flex: '1 1 140px', width: 'auto' }} />
          <button className="btn">{tr('Ajouter')}</button>
        </form>
      </section>
      {incoming.length > 0 && (
        <section className="card" aria-label={tr('Demandes reçues')}><h2>{tr('Demandes reçues')}</h2>
          <ul className="th">{incoming.map(f => <li key={f.friendship_id}><span style={{ flex: 1 }}>{f.name}</span><button className="chip" onClick={() => void acceptFriend(sb, f.friendship_id).then(refresh)}>{tr('Accepter')}</button><button className="chip" onClick={() => void removeFriend(sb, f.friendship_id).then(refresh)}>{tr('Refuser')}</button><BlockButton userId={f.user_id} name={f.name} /></li>)}</ul>
        </section>
      )}
      <section aria-label={tr('Mes amies')}>
        <h2>{tr('Mes amies')}</h2>
        <StateView status={friends.isPending ? 'loading' : friends.isError ? 'error' : accepted.length ? 'ready' : 'empty'} empty={tr('Partage ton code ami pour commencer.')} onRetry={() => void friends.refetch()}>
          <ul className="th">{accepted.map(f => (
            <li key={f.friendship_id} className="friend">
              <span style={{ flex: 1 }}><b>{f.name}</b></span>
              <button className="chip" onClick={() => void startConversation(sb, f.user_id).then(id => { location.hash = '#/messages/' + id })}>{tr('Écrire')}</button>
              <label className="chk"><input type="checkbox" checked={f.can_view_stories} onChange={e => void setStoryVisibility(sb, f.friendship_id, e.target.checked).then(refresh)} /> {tr('Mes stories')}</label>
              <BlockButton userId={f.user_id} name={f.name} />
            </li>
          ))}</ul>
        </StateView>
        {outgoing.length > 0 && <p className="mut">En attente : {outgoing.map(f => f.name).join(', ')}.</p>}
        {blocked.length > 0 && <details><summary>{tr('Personnes bloquées')} ({blocked.length})</summary><ul className="th">{blocked.map(f => <li key={f.friendship_id}><span style={{ flex: 1 }}>{f.name}</span><button className="chip" onClick={() => void removeFriend(sb, f.friendship_id).then(refresh)}>{tr('Débloquer')}</button></li>)}</ul></details>}
      </section>
      <StoryViewer story={view} all={view ? byUser.get(view.user_id) ?? [] : []} onClose={() => setView(null)} onDeleted={() => { setView(null); refresh() }} />
    </>
  )
}

function StoryViewer({ story, all, onClose, onDeleted }: { story: Story | null; all: Story[]; onClose: () => void; onDeleted: () => void }) {
  const sb = getSupabase()!
  const [i, setI] = useState(0)
  const cur = all[Math.min(i, all.length - 1)] ?? story
  const url = useQuery({ queryKey: ['story-url', cur?.id], enabled: !!cur, staleTime: 240_000, queryFn: () => (cur ? storyUrl(sb, cur.media_url) : null) })
  if (!story || !cur) return null
  return (
    <BottomSheet open onClose={() => { setI(0); onClose() }} title={(cur.mine ? tr('Ma story') : tr('Story de') + ' ' + cur.name) + ' · ' + ago(cur.created_at)}>
      <div className="story-view">
        {url.data ? (cur.media_type === 'video' ? <video src={url.data} controls playsInline autoPlay muted /> : <img src={url.data} alt={tr('Story de') + ' ' + cur.name} />) : <p className="mut">{tr('Chargement…')}</p>}
      </div>
      <div className="row">
        {all.length > 1 && <><button className="chip" disabled={i === 0} onClick={() => setI(i - 1)}>{tr('Précédente')}</button><button className="chip" disabled={i >= all.length - 1} onClick={() => setI(i + 1)}>{tr('Suivante')}</button></>}
        {cur.mine
          ? <button className="chip" onClick={() => void deleteStory(sb, cur).then(onDeleted)}>{tr('Supprimer ma story')}</button>
          : <><ReportButton target={{ type: 'story', id: cur.id }} label={tr('la story de') + ' ' + cur.name} /><BlockButton userId={cur.user_id} name={cur.name} onDone={onClose} /></>}
      </div>
    </BottomSheet>
  )
}
