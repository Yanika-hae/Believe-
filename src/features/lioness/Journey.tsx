// Chemin de la lionne : jauge du jour (animée, visible à la première visite de la journée, puis elle s'efface) et feuille « son chemin ».
import { useEffect, useState } from 'react'
import { today } from '../../lib'
import type { State } from '../../lib'
import type { Upd } from '../../ui'
import { BottomSheet } from '../../components/ui/kit'
import { Lion } from '../../components/ui/Lion'
import { DOMAINS, cleanLionName, domainXp, jesusWord, lionNameOf, nextStep, stagesFor, xpFrom } from './growth'
import { gender, grammar } from '../gender/gender'
import { trLabel } from '../../verses'

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Jauge du jour : la progression gagnée depuis la dernière visite se remplit sous vos yeux, puis la carte disparaît jusqu'au lendemain. */
export function DailyGrowth({ S, upd, onOpen }: { S: State; upd: Upd; onOpen: () => void }) {
  const xp = xpFrom(S), g = nextStep(xp), prev = Math.min(S.ui.growXp ?? xp, xp)
  const p0 = nextStep(prev), startPct = p0.stage === g.stage ? p0.pct : 0, gained = xp - prev
  const [pct, setPct] = useState(reduced() ? g.pct : startPct), [leaving, setLeaving] = useState(false)
  const seen = S.ui.growSeen === today()
  const male = gender(S) === 'm', STAGES = stagesFor(gender(S))
  const name = lionNameOf(S), st = STAGES[g.stage], dx = domainXp(S), max = Math.max(1, ...Object.values(dx))
  useEffect(() => { if (seen) return; const t = setTimeout(() => setPct(g.pct), 250); return () => clearTimeout(t) }, [seen, g.pct])
  const close = () => { setLeaving(true); setTimeout(() => upd(s => { s.ui.growSeen = today(); s.ui.growXp = xp }, undefined, true), reduced() ? 0 : 350) }
  useEffect(() => { if (seen) return; const t = setTimeout(close, 12_000); return () => clearTimeout(t) }, [seen])
  if (seen) return null
  return (
    <section className={'grow-day' + (leaving ? ' out' : '')} aria-label={'Croissance de ' + name}>
      <div className="gd-head">
        <div>
          <small>Étape {g.stage + 1} sur 5</small>
          <h2>{st.name} · {st.virtue}</h2>
        </div>
        {gained > 0 && <span className="gd-plus" aria-label={gained + ' points gagnés'}>+{gained}</span>}
      </div>
      <div className="gd-bar" role="progressbar" aria-label={g.next === null ? 'Étape finale atteinte' : 'Progression vers ' + STAGES[g.next].name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.pct}>
        <i style={{ width: pct + '%' }} />
      </div>
      <p className="gd-left">{g.next === null ? name + (male ? ' est roi, fidèle comme Daniel. Continue de servir.' : ' est reine, comme Esther. Continue de rayonner.') : 'Encore ' + g.left + ' points pour devenir ' + STAGES[g.next].name + '.'}</p>
      <ul className="gd-dom" aria-label="Équilibre de vie">
        {DOMAINS.map(d => <li key={d.key}><span>{d.label}</span><b style={{ width: Math.round((dx[d.key] / max) * 100) + '%' }} /></li>)}
      </ul>
      <div className="row">
        <button className="btn" onClick={close}>Continuer</button>
        <button className="btn alt" onClick={onOpen}>Voir le chemin de {name}</button>
      </div>
    </section>
  )
}

/** Feuille du chemin : les 5 étapes bibliques, les 5 domaines de vie, et le nom de la lionne. */
export function JourneySheet({ S, upd, open, onClose }: { S: State; upd: Upd; open: boolean; onClose: () => void }) {
  const xp = xpFrom(S), g = nextStep(xp), dx = domainXp(S), name = lionNameOf(S)
  const male = gender(S) === 'm', STAGES = stagesFor(gender(S))
  const [v, setV] = useState(S.ui.lionName ?? ''), [er, setEr] = useState('')
  const rename = () => {
    const n = cleanLionName(v)
    if (!n) return setEr('Choisissez un prénom de 1 à 20 lettres.')
    setEr(''); upd(s => { s.ui.lionName = n }, (male ? 'Il' : 'Elle') + ' s’appelle désormais ' + n + '.')
  }
  return (
    <BottomSheet open={open} onClose={onClose} title={'Le chemin de ' + name}>
      <p>Devenir {grammar(S) === 'm' ? 'un homme accompli' : grammar(S) === 'f' ? 'une femme accomplie' : 'une personne accomplie'} selon la Bible, aujourd’hui : prendre soin de soi et des autres, nourrir l’esprit, le corps et l’intelligence, et bâtir son œuvre avec intégrité. Un chemin ouvert à toutes et à tous.</p>
      <ol className="journey">
        {STAGES.map((x, i) => (
          <li key={x.name} className={i < g.stage ? 'done' : i === g.stage ? 'now' : ''}>
            <Lion state={i === g.stage ? 'idle_welcome' : 'rest_evening'} size={46} stage={i as 0 | 1 | 2 | 3 | 4} decorative />
            <div>
              <b>{x.name}</b> — {x.virtue} <small className="mut">({x.ref})</small>
              <p className="mut" style={{ margin: '2px 0 0' }}>{x.today}</p>
              {jesusWord(x) && <p style={{ margin: '2px 0' }}><small>« {jesusWord(x)![1]} » <span className="mut">({jesusWord(x)![0]}, {trLabel(jesusWord(x)!)})</span></small></p>}
              <small>{i < g.stage ? 'Étape franchie' : i === g.stage ? 'Étape en cours' : 'Dès ' + x.min + ' points'}</small>
            </div>
          </li>
        ))}
      </ol>
      <h3>Équilibre de vie</h3>
      <ul className="gd-dom solid">{DOMAINS.map(d => <li key={d.key}><span>{d.label} · {dx[d.key]} pts</span><b style={{ width: Math.round((dx[d.key] / Math.max(1, ...Object.values(dx))) * 100) + '%' }} /></li>)}</ul>
      <h3>Changer son prénom</h3>
      <form className="row" onSubmit={e => { e.preventDefault(); rename() }}>
        <input aria-label={"Prénom de " + name} maxLength={20} value={v} placeholder="Ex. Ava, Zara, Joy" onChange={e => setV(e.target.value)} style={{ width: 'auto', flex: '1 1 160px' }} />
        <button className="btn alt">Renommer</button>
      </form>
      {er && <p className="ko" role="alert">{er}</p>}
      <p className="mut"><small>Total : {xp} points. Chaque habitude, prière, gratitude, journée à 10 000 pas, séance, quiz, livre terminé, tâche accomplie et semaine réussie compte.</small></p>
    </BottomSheet>
  )
}
