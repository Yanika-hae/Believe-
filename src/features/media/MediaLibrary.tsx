// Contenus audio de « Élan, Louange & Podcasts » publiés depuis le Back-Office : louange, danse, podcasts, élan. Lecture persistante avec reprise.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { Play } from 'lucide-react'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { Icon, StateView } from '../../components/ui/kit'
import { playTrack, savedPos, usePlayer } from './player'
import { ytId } from '../../media'

export const MediaItem = z.object({ id: z.string().uuid(), type: z.enum(['louange', 'danse', 'podcast', 'elan']), title: z.string(), author: z.string().nullable(), audio_or_video_url: z.string().url(), duration_seconds: z.number().int(), is_premium: z.boolean() })
export type MediaItem = z.infer<typeof MediaItem>
const TYPE: Record<MediaItem['type'], string> = { elan: 'Élan', louange: 'Louange', danse: 'Danse', podcast: 'Podcasts' }

/** Les écoutes en ligne ne sont demandées qu'avec un compte (sans compte : rien n'est affiché ni demandé). */
type OnVideo = (v: { id: string; t: string }) => void
export default function MediaLibrary({ account, onVideo }: Pick<P, 'account'> & { onVideo?: OnVideo }) {
  return account?.session ? <Online onVideo={onVideo} /> : null
}

function Online({ onVideo }: { onVideo?: OnVideo }) {
  const player = usePlayer()
  const [type, setType] = useState<MediaItem['type'] | 'all'>('all')
  const q = useQuery({
    queryKey: ['inspiration-media'],
    queryFn: async () => {
      const sb = getSupabase(); if (!sb) return []
      const { data, error } = await sb.from('inspiration_media').select('id, type, title, author, audio_or_video_url, duration_seconds, is_premium').order('created_at', { ascending: false }).limit(200)
      if (error) throw new Error('media')
      return z.array(MediaItem).parse(data).filter(m => m.audio_or_video_url.startsWith('https://'))
    },
  })
  const list = (q.data ?? []).filter(m => type === 'all' || m.type === type), pos = savedPos()
  return (
    <section aria-label="Écoutes">
      <h2>Écoutes</h2>
      <div className="chips" role="group" aria-label="Type">{(['all', 'elan', 'louange', 'danse', 'podcast'] as const).map(t => <button key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{t === 'all' ? 'Tout' : TYPE[t]}</button>)}</div>
      <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : list.length ? 'ready' : 'empty'} empty="De nouvelles écoutes arrivent bientôt." onRetry={() => void q.refetch()}>
        <ul className="th">{list.map(m => (
          <li key={m.id}>
            <button className="ib" aria-label={'Écouter ' + m.title} onClick={() => { const yt = ytId(m.audio_or_video_url); if (yt && onVideo) { onVideo({ id: yt, t: m.title }); try { document.querySelector('main')?.scrollIntoView?.({ behavior: 'smooth' }) } catch { /* sans effet */ } } else playTrack({ id: m.id, title: m.title, author: m.author, url: m.audio_or_video_url }) }}><Icon of={Play} size={18} /></button>
            <span><b>{m.title}</b><br /><small className="mut">{TYPE[m.type]}{m.author ? ' · ' + m.author : ''}{pos[m.id] ? ' · reprise à ' + Math.floor(pos[m.id] / 60) + ' min' : ''}{player.track?.id === m.id && player.playing ? ' · en cours' : ''}</small></span>
          </li>
        ))}</ul>
      </StateView>
    </section>
  )
}
