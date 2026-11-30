// Compléments de la page Habitudes : Journée calme, rappels quotidiens, suggestions guidées.
import { Moon, BellRing, Plus } from 'lucide-react'
import { today } from '../../lib'
import type { State } from '../../lib'
import type { Upd } from '../../ui'
import { Icon, InfoButton } from '../../components/ui/kit'
import { addSuggestion, isCalm, missingSuggestions, toggleCalm, NUDGE_HOURS } from './habits'

export function CalmAndNudges({ S, upd }: { S: State; upd: Upd }) {
  const calm = isCalm(S, today()), on = !!S.nudge?.on
  return (
    <div className="card">
      <div className="row" style={{ alignItems: 'center' }}>
        <button className="btn alt" aria-pressed={calm} onClick={() => upd(s => { toggleCalm(s, today()) }, calm ? 'Journée calme retirée.' : 'Journée calme activée : votre série est préservée aujourd’hui.')}>
          <Icon of={Moon} size={18} /> {calm ? 'Journée calme activée' : 'Activer la Journée calme'}
        </button>
        <InfoButton topic="Journée calme"><p>Un jour de pause, sans culpabilité : votre série est gelée pendant 24 heures. Elle ne s’arrête pas, elle reprend demain là où vous l’avez laissée. Les rappels du jour sont mis en sourdine.</p></InfoButton>
      </div>
      <div className="row" style={{ alignItems: 'center' }}>
        <label className="chk" style={{ margin: 0 }}>
          <input type="checkbox" checked={on} disabled={!S.consents.notif} onChange={e => upd(s => { s.nudge = { on: e.target.checked, last: s.nudge?.last ?? null } }, e.target.checked ? 'Rappels quotidiens activés.' : 'Rappels quotidiens désactivés.')} />
          <span><Icon of={BellRing} size={18} /> Rappels motivants ({NUDGE_HOURS.map(h => String(h).padStart(2, '0') + ' h').join(', ')})</span>
        </label>
        <InfoButton topic="Rappels quotidiens">
          <p>Trois rappels au plus par jour : le matin pour lancer l’élan, à midi et le soir seulement s’il reste des habitudes à faire. Rien n’est envoyé un jour de Journée calme.</p>
          <p>Sur le Web, les rappels arrivent tant que Believe est ouvert ; dans l’application mobile, ils sont programmés sur le téléphone.</p>
          {!S.consents.notif && <p><a href="#/5/confidentialite">Activer l’accord « Notifications »</a> pour les recevoir.</p>}
        </InfoButton>
      </div>
    </div>
  )
}

export function Suggestions({ S, upd }: { S: State; upd: Upd }) {
  const list = missingSuggestions(S)
  if (!list.length) return null
  return (
    <div className="card">
      <div className="ti"><h2>Suggestions</h2><InfoButton topic="Suggestions"><p>Des habitudes guidées, prêtes à l’emploi. Elles s’ajoutent librement, en plus de vos habitudes personnalisées.</p></InfoButton></div>
      <ul className="hub" role="list">
        {list.map(x => (
          <li key={x.k}>
            <button className="hub-it t-emerald" style={{ width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer' }} onClick={() => upd(s => { addSuggestion(s, x.k) }, 'Habitude ajoutée : ' + x.n + '.')}>
              <span className="hub-ic"><Icon of={Plus} /></span><span className="hub-tx"><b>{x.n}</b><small>{x.c}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
