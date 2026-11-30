// Cartes Podomètre et Habitudes du jour (accueil), et historique des pas (rubrique Sport).
import { useState } from 'react'
import { Footprints } from 'lucide-react'
import { today } from '../../lib'
import type { State } from '../../lib'
import type { Upd } from '../../ui'
import type { PaywallContext } from '../billing/plans'
import type { Entitlement } from '../billing/useEntitlement'
import type { Account } from '../auth/useAccount'
import { Icon, InfoButton } from '../../components/ui/kit'
import { celebrateDay, completesDay, lionSay } from '../../components/ui/LionMoment'
import { line } from '../lioness/voice'
import { FREE_HISTORY_DAYS, STEP_GOAL, lastDays, monthly, setSteps } from './steps'
import { isNative, platform, stepsToday } from '../../native'

const fmt = (n: number) => n.toLocaleString('fr-FR')

export function StepsCard({ S, upd }: { S: State; upd: Upd }) {
  const cur = S.steps[today()] ?? null
  const [v, setV] = useState(''), [er, setEr] = useState('')
  const save = () => {
    const n = Number(v.replace(/\s/g, ''))
    if (!Number.isInteger(n) || n < 0 || n > 200_000) return setEr('Saisissez un nombre de pas entre 0 et 200 000.')
    setEr(''); setV('')
    upd(s => { setSteps(s, today(), n) }, n >= STEP_GOAL ? 'Objectif de 10 000 pas atteint : habitude validée.' : 'Pas du jour enregistrés.')
    if (n >= STEP_GOAL && (cur ?? 0) < STEP_GOAL) lionSay(line('steps_goal', today()))
  }
  const native = isNative()
  const importHealth = async () => {
    const n = await stepsToday()
    if (n === null) return setEr('Lecture impossible : autorise Believe à lire tes pas dans ' + (platform() === 'ios' ? 'Apple Santé' : 'Health Connect') + '.')
    setEr(''); upd(s => { setSteps(s, today(), n) }, 'Pas du jour importés : ' + fmt(n) + '.')
    if (n >= STEP_GOAL && (cur ?? 0) < STEP_GOAL) lionSay(line('steps_goal', today()))
  }
  const pct = cur === null ? 0 : Math.min(100, Math.round((cur / STEP_GOAL) * 100))
  return (
    <section className="card" aria-label="Podomètre">
      <div className="ti"><h2><Icon of={Footprints} size={20} /> Pas du jour</h2>
        <InfoButton topic="Podomètre"><p>Dans l’application mobile, vos pas sont lus depuis Apple Santé ou Health Connect, avec votre accord. Ici, vous pouvez les saisir en un geste ou utiliser le podomètre de la rubrique Sport. À 10 000 pas, l’habitude « 10 000 pas » est validée automatiquement.</p></InfoButton>
      </div>
      <p className="big"><b>{cur === null ? '—' : fmt(cur)}</b> <span className="mut">/ {fmt(STEP_GOAL)}</span></p>
      <div className="meter" role="progressbar" aria-label="Progression vers 10 000 pas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: pct + '%' }} /></div>
      <form className="row" onSubmit={e => { e.preventDefault(); save() }}>
        <input inputMode="numeric" aria-label="Nombre de pas aujourd’hui" placeholder="Ex. 8 500" style={{ width: '9em' }} value={v} onChange={e => setV(e.target.value)} />
        <button className="btn alt">Enregistrer mes pas</button>
      </form>
      {native && S.consents.health && <button className="btn alt" onClick={() => void importHealth()}>Importer mes pas depuis {platform() === 'ios' ? 'Apple Santé' : 'Health Connect'}</button>}
      {er && <p className="ko" role="alert">{er}</p>}
    </section>
  )
}

/** Habitudes du jour sur l'accueil : cochables en un geste. */
export function TodayHabits({ S, upd }: { S: State; upd: Upd }) {
  const k = today(), done = new Set(S.checks[k] ?? [])
  if (!S.habits.length) return null
  const tog = (id: string) => {
    const before = S.checks[k] ?? [], after = before.includes(id) ? before.filter(x => x !== id) : [...before, id]
    upd(s => { const a = s.checks[k] ?? (s.checks[k] = []), i = a.indexOf(id); if (i < 0) a.push(id); else a.splice(i, 1); if (!a.length) delete s.checks[k] })
    if (completesDay(S.habits.map(h => h.id), before, after)) celebrateDay(k)
    else if (after.length > before.length) lionSay(line('habit_checked', id + after.length))
  }
  return (
    <section className="card" aria-label="Habitudes du jour">
      <div className="ti"><h2>Habitudes du jour</h2><a className="chip" href="#/6">Toutes</a></div>
      <ul className="th">
        {S.habits.map(h => <li key={h.id}><button className="cb" aria-pressed={done.has(h.id)} aria-label={h.n + ', aujourd’hui'} onClick={() => tog(h.id)}>{done.has(h.id) ? '✓' : ''}</button><span>{h.n}</span></li>)}
      </ul>
    </section>
  )
}

export function StepsHistory({ S, account, ent, paywall }: { S: State; account?: Account; ent?: Entitlement; paywall?: (c: PaywallContext) => void }) {
  const [all, setAll] = useState(false)
  // Gratuit : 7 jours ; l'historique complet relève de Believe Pro quand l'abonnement est disponible sur ce déploiement.
  const gated = !!account?.available && !!ent && !!paywall && !ent.isPro && (ent.status === 'ready' || ent.status === 'signed_out')
  const week = lastDays(S, FREE_HISTORY_DAYS), max = Math.max(STEP_GOAL, ...week.map(d => d.n ?? 0))
  return (
    <section className="card" aria-label="Historique des pas">
      <h2>Historique des pas</h2>
      <div className="bars" role="img" aria-label={'Pas des 7 derniers jours : ' + week.map(d => (d.n ?? 0)).join(', ')}>
        {week.map(d => <div key={d.day}><i style={{ height: ((d.n ?? 0) / max) * 70 }} />{new Date(d.day + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short' })}</div>)}
      </div>
      {!all
        ? <button className="btn alt" onClick={() => (gated && paywall ? paywall('steps_history') : setAll(true))}>Historique complet et statistiques mensuelles</button>
        : (
          <table className="tbl"><caption className="sr">Statistiques mensuelles des pas</caption>
            <thead><tr><th scope="col">Mois</th><th scope="col">Moyenne / jour</th><th scope="col">Jours ≥ 10 000</th></tr></thead>
            <tbody>{monthly(S).map(m => <tr key={m.month}><td>{new Date(m.month + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</td><td>{fmt(m.avg)}</td><td>{m.goalDays} / {m.days}</td></tr>)}</tbody>
          </table>
        )}
    </section>
  )
}

