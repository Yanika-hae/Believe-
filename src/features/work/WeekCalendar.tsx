// Espace Pro : calendrier simplifié de la semaine (cahier des charges, Phase 1 §3) — tâches datées par jour, ajout rapide en deux champs.
// Mêmes tâches que la matrice d'Eisenhower (une seule source), mêmes rappels.
import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { addD, iso, today } from '../../lib'
import type { State } from '../../lib'
import type { Task } from '../../cal'
import type { Upd } from '../../ui'
import { startsReminded } from '../../remind'
import { Icon, InfoButton } from '../../components/ui/kit'

/** Tâches de chaque jour des 7 prochains jours, triées par heure (aujourd'hui en premier). */
export function weekPlan(tasks: readonly Task[], from = new Date()): { day: string; items: Task[] }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = iso(addD(from, i))
    const items = tasks.filter(t => t.due && t.due.slice(0, 10) === day).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))
    return { day, items }
  })
}

export function quickTask(title: string, day: string, time: string, remind: number, now = Date.now()): Task | null {
  const t = title.trim().slice(0, 300)
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null
  const due = day + 'T' + time
  if (Number.isNaN(Date.parse(due))) return null
  return { id: 't' + now.toString(36) + Math.random().toString(36).slice(2, 5), t, imp: false, due, done: false, p: null, ...(startsReminded(due, now, remind) ? { r: due } : {}) }
}

const label = (day: string) => {
  const d = new Date(day + 'T12:00:00')
  return day === today() ? 'Aujourd’hui' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })
}

export function WeekCalendar({ S, upd }: { S: State; upd: Upd }) {
  const [title, setTitle] = useState(''), [day, setDay] = useState(today()), [time, setTime] = useState('09:00'), [er, setEr] = useState('')
  const plan = weekPlan(S.tasks)
  const add = () => {
    const task = quickTask(title, day, time, S.settings.remind)
    if (!task) return setEr('Indiquez un intitulé, un jour et une heure.')
    setEr(''); setTitle('')
    upd(s => { s.tasks.push(task) }, 'Ajouté au planning : ' + task.t + '.')
  }
  return (
    <section className="card" aria-label="Planning de la semaine">
      <div className="ti"><h2>Planning de la semaine</h2>
        <InfoButton topic="Planning"><p>Vos rendez-vous et tâches datées des 7 prochains jours. Ils apparaissent aussi dans la matrice des priorités et profitent des mêmes rappels.</p></InfoButton>
      </div>
      <form className="row" onSubmit={e => { e.preventDefault(); add() }}>
        <input aria-label="Intitulé du rendez-vous" placeholder="Réunion, appel, dossier…" style={{ flex: '1 1 160px', width: 'auto' }} value={title} onChange={e => setTitle(e.target.value)} />
        <input type="date" aria-label="Jour" min={today()} value={day} onChange={e => setDay(e.target.value)} style={{ width: 'auto' }} />
        <input type="time" aria-label="Heure" value={time} onChange={e => setTime(e.target.value)} style={{ width: 'auto' }} />
        <button className="btn"><Icon of={CalendarPlus} size={18} /> Planifier</button>
      </form>
      {er && <p className="ko" role="alert">{er}</p>}
      <ol className="wk">
        {plan.map(p => (
          <li key={p.day}>
            <b>{label(p.day)}</b>
            {p.items.length
              ? <ul>{p.items.map(t => <li key={t.id} className={t.done ? 'mut' : ''}><time dateTime={t.due ?? ''}>{(t.due ?? '').slice(11, 16)}</time> {t.t}</li>)}</ul>
              : <span className="mut"> — libre</span>}
          </li>
        ))}
      </ol>
    </section>
  )
}
