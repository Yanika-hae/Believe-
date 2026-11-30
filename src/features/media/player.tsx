// Lecteur audio persistant (Élan, Louange & Podcasts) : la lecture continue en changeant de rubrique, et reprend là où elle s'était arrêtée.
// Un seul élément <audio> pour toute l'application ; la position est gardée sur l'appareil (et dans le compte, si connecté).
import { useSyncExternalStore } from 'react'
import { Pause, Play, X } from 'lucide-react'
import { Icon } from '../../components/ui/kit'
import { getSupabase } from '../../infra/supabase'

export interface Track { id: string; title: string; author: string | null; url: string }
interface PlayerState { track: Track | null; playing: boolean; pos: number; dur: number }

const POS_KEY = 'believe:media-pos'
let st: PlayerState = { track: null, playing: false, pos: 0, dur: 0 }
let audio: HTMLAudioElement | null = null
let uid: string | null = null
let lastSave = 0
const subs = new Set<() => void>()
const set = (p: Partial<PlayerState>) => { st = { ...st, ...p }; subs.forEach(f => f()) }

export const setPlayerUser = (id: string | null) => { uid = id }

/** Positions de reprise (identifiant → secondes), sur l'appareil. */
export function savedPos(): Record<string, number> {
  try { const v: unknown = JSON.parse(localStorage.getItem(POS_KEY) ?? '{}'); return v && typeof v === 'object' ? (v as Record<string, number>) : {} } catch { return {} }
}
function savePos(id: string, pos: number, done: boolean) {
  try { const all = savedPos(); if (done) delete all[id]; else all[id] = Math.floor(pos); localStorage.setItem(POS_KEY, JSON.stringify(all)) } catch { /* stockage indisponible */ }
  const sb = getSupabase()
  if (sb && uid) void sb.from('user_media_progress').upsert({ user_id: uid, media_id: id, last_position_seconds: Math.floor(pos), is_completed: done }, { onConflict: 'user_id,media_id' })
}

function el(): HTMLAudioElement {
  if (audio) return audio
  const a = new Audio()
  a.preload = 'metadata'
  a.addEventListener('timeupdate', () => {
    set({ pos: a.currentTime, dur: Number.isFinite(a.duration) ? a.duration : 0 })
    if (st.track && Date.now() - lastSave > 5000) { lastSave = Date.now(); savePos(st.track.id, a.currentTime, false) }
  })
  a.addEventListener('play', () => set({ playing: true }))
  a.addEventListener('pause', () => { set({ playing: false }); if (st.track) savePos(st.track.id, a.currentTime, false) })
  a.addEventListener('ended', () => { set({ playing: false }); if (st.track) savePos(st.track.id, 0, true) })
  audio = a
  return a
}

/** Lance une piste, reprise à la dernière position connue. */
export function playTrack(t: Track): void {
  const a = el()
  if (st.track?.id !== t.id) {
    a.src = t.url
    const from = savedPos()[t.id] ?? 0
    a.currentTime = from
    set({ track: t, pos: from })
  }
  void a.play().catch(() => set({ playing: false }))
}
export const togglePlay = () => { const a = el(); if (a.paused) void a.play().catch(() => undefined); else a.pause() }
export function stopPlayer(): void { const a = el(); a.pause(); if (st.track) savePos(st.track.id, a.currentTime, false); a.removeAttribute('src'); set({ track: null, playing: false, pos: 0, dur: 0 }) }

export const usePlayer = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => st, () => st)

const mmss = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

/** Mini-lecteur au-dessus de la barre du bas, présent sur toutes les rubriques pendant la lecture. */
export function MiniPlayer() {
  const p = usePlayer()
  if (!p.track) return null
  return (
    <div className="mini-player" role="region" aria-label="Lecteur audio">
      <button className="ib" aria-label={p.playing ? 'Pause' : 'Lecture'} onClick={togglePlay}><Icon of={p.playing ? Pause : Play} size={18} /></button>
      <div className="mp-tx"><b>{p.track.title}</b><small>{p.track.author ? p.track.author + ' · ' : ''}{mmss(p.pos)}{p.dur ? ' / ' + mmss(p.dur) : ''}</small></div>
      <button className="ib" aria-label="Fermer le lecteur" onClick={stopPlayer}><Icon of={X} size={18} /></button>
      {p.dur > 0 && <i className="mp-bar" style={{ width: Math.min(100, (p.pos / p.dur) * 100) + '%' }} />}
    </div>
  )
}
