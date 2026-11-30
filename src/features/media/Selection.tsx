// « Sélection Believe » : vidéos et chaînes YouTube choisies pour l'application (clips, chaînes et playlists officiels),
// lues dans le lecteur intégré officiel. Louange, danse, podcasts, élan, métiers, débats et actualité.
// Aucune miniature n'est chargée (pas de requête vers Google avant un clic) ; rien ne démarre seul.
import { useState } from 'react'
import { z } from 'zod'
import raw from '../../content/youtube.json'

const Type = z.enum(['louange', 'danse', 'podcast', 'elan', 'metiers', 'debat', 'actualite'])
const Item = z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{11}$/), type: Type, lang: z.enum(['fr', 'en']), title: z.string().min(1), by: z.string().min(1) })
const Channel = z.object({ list: z.string().regex(/^(UU|PL)[A-Za-z0-9_-]{16,40}$/), type: Type, title: z.string().min(1), by: z.string().min(1) })
export type PickItem = z.infer<typeof Item>
export type PickChannel = z.infer<typeof Channel>
const DATA = z.object({ items: z.array(Item), channels: z.array(Channel).default([]) }).parse(raw)
export const SELECTION: readonly PickItem[] = DATA.items
export const CHANNELS: readonly PickChannel[] = DATA.channels
export type Playable = { id?: string; list?: string; t: string }
const TABS: [z.infer<typeof Type> | 'all', string][] = [['all', 'Tout'], ['louange', 'Louange'], ['danse', 'Danse'], ['podcast', 'Podcasts'], ['elan', 'Élan'], ['metiers', 'Métiers'], ['debat', 'Débats'], ['actualite', 'Actualité']]

const toTop = () => { try { document.querySelector('main')?.scrollIntoView?.({ behavior: 'smooth' }) } catch { /* sans effet */ } }

export default function Selection({ onPlay, onAdd }: { onPlay: (v: Playable) => void; onAdd: (id: string, t: string, k: 'danse' | 'louange') => void }) {
  const [tab, setTab] = useState<z.infer<typeof Type> | 'all'>('all')
  const list = SELECTION.filter(v => tab === 'all' || v.type === tab)
  const chans = CHANNELS.filter(c => tab === 'all' || c.type === tab)
  return (
    <section aria-labelledby="sel-h">
      <h2 id="sel-h">Sélection Believe</h2>
      <div className="chips" role="group" aria-label="Type de vidéo">{TABS.map(([k, l]) => <button key={k} className="chip" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      <ul className="th">
        {chans.map(c => (
          <li key={c.list}>
            <span style={{ flex: 1 }}><b>{c.title}</b><br /><small className="mut">{c.by} · dernières vidéos, toujours à jour</small></span>
            <button className="chip" aria-label={'Regarder ' + c.title} onClick={() => { onPlay({ list: c.list, t: c.title + ' · ' + c.by }); toTop() }}>Regarder</button>
          </li>
        ))}
        {list.map(v => (
          <li key={v.id}>
            <span style={{ flex: 1 }}><b>{v.title}</b><br /><small className="mut">{v.by}{v.lang === 'en' ? ' · en anglais' : ''}</small></span>
            <span className="row">
              <button className="chip" aria-label={'Regarder ' + v.title} onClick={() => { onPlay({ id: v.id, t: v.title + ' · ' + v.by }); toTop() }}>Regarder</button>
              {(v.type === 'louange' || v.type === 'danse') && <button className="chip" aria-label={'Ajouter ' + v.title + ' à ma playlist'} onClick={() => onAdd(v.id, v.title + ' · ' + v.by, v.type === 'danse' ? 'danse' : 'louange')}>Ajouter</button>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
