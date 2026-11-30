// « Sélection Believe » : vidéos YouTube choisies pour l'application (clips et chaînes officiels), lues dans le lecteur intégré officiel.
// Aucune miniature n'est chargée (pas de requête vers Google avant un clic) ; rien ne démarre seul.
import { useState } from 'react'
import { z } from 'zod'
import raw from '../../content/youtube.json'

const Item = z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{11}$/), type: z.enum(['louange', 'danse', 'podcast', 'elan']), lang: z.enum(['fr', 'en']), title: z.string().min(1), by: z.string().min(1) })
export type PickItem = z.infer<typeof Item>
export const SELECTION: readonly PickItem[] = z.object({ items: z.array(Item) }).parse(raw).items
const TABS: [PickItem['type'] | 'all', string][] = [['all', 'Tout'], ['louange', 'Louange'], ['danse', 'Danse'], ['podcast', 'Podcasts'], ['elan', 'Élan']]

export default function Selection({ onPlay, onAdd }: { onPlay: (v: { id: string; t: string }) => void; onAdd: (id: string, t: string, k: 'danse' | 'louange') => void }) {
  const [tab, setTab] = useState<PickItem['type'] | 'all'>('all')
  const list = SELECTION.filter(v => tab === 'all' || v.type === tab)
  return (
    <section aria-labelledby="sel-h">
      <h2 id="sel-h">Sélection Believe</h2>
      <div className="chips" role="group" aria-label="Type de vidéo">{TABS.map(([k, l]) => <button key={k} className="chip" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      <ul className="th">{list.map(v => (
        <li key={v.id}>
          <span style={{ flex: 1 }}><b>{v.title}</b><br /><small className="mut">{v.by}{v.lang === 'en' ? ' · en anglais' : ''}</small></span>
          <span className="row">
            <button className="chip" aria-label={'Regarder ' + v.title} onClick={() => { onPlay({ id: v.id, t: v.title + ' · ' + v.by }); try { document.querySelector('main')?.scrollIntoView?.({ behavior: 'smooth' }) } catch { /* sans effet */ } }}>Regarder</button>
            {(v.type === 'louange' || v.type === 'danse') && <button className="chip" aria-label={'Ajouter ' + v.title + ' à ma playlist'} onClick={() => onAdd(v.id, v.title + ' · ' + v.by, v.type === 'danse' ? 'danse' : 'louange')}>Ajouter</button>}
          </span>
        </li>
      ))}</ul>
    </section>
  )
}
