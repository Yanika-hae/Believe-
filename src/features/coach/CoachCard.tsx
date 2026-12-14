// Coaching sportif : séance sur mesure (objectif, niveau, durée, lieu), sans aucune donnée de santé.
// Gratuit : une séance sur mesure par jour, puis invitation douce à Believe Pro ; service indisponible : séance prête.
import { useState } from 'react'
import { tr } from '../../i18n/tr'
import { z } from 'zod'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { InfoButton } from '../../components/ui/kit'
import { CoachPlan, CoachRequest, fallbackPlan } from '../../../supabase/functions/_shared/coach'
import i18n from 'i18next'
import { adapt, ageBandOf, exerciseById } from '../../../supabase/functions/_shared/exercises'
import ExerciseFigure from './ExerciseFigure'

const Res = z.object({ ok: z.boolean(), plan: CoachPlan.optional(), code: z.string().optional(), degraded: z.boolean().optional() })
const GOALS: [CoachRequest['goal'], string][] = [['forme', 'Remise en forme'], ['force', 'Renforcement'], ['souplesse', 'Souplesse'], ['cardio', 'Cardio'], ['detente', 'Détente']]
const mmss = (s: number) => (s >= 60 ? Math.round(s / 60) + ' min' : s + ' s')

export default function CoachCard({ account, paywall, S }: Pick<P, 'account' | 'paywall'> & { S?: P['S'] }) {
  const band = ageBandOf(S?.profile?.age), [useAge, setUseAge] = useState(false)
  const [q0, setQ] = useState<CoachRequest>({ goal: 'forme', level: 'debutante', minutes: 20, place: 'maison' })
  const q: CoachRequest = useAge && band ? { ...q0, ageBand: band } : q0
  const [plan, setPlan] = useState<CoachPlan | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState('')
  const go = async () => {
    setBusy(true); setNote('')
    const sb = getSupabase()
    try {
      if (!sb || !account?.session) { setPlan(fallbackPlan(q)); setNote(tr('Séance prête. Avec un compte, ta coach la prépare sur mesure.')); return }
      const { data, error } = await sb.functions.invoke<unknown>('ai-coach', { body: q })
      let body: unknown = data
      if (error && 'context' in error && error.context instanceof Response) { try { body = await error.context.json() } catch { body = null } }
      const r = Res.safeParse(body)
      if (r.success && r.data.code === 'daily_limit') { setPlan(fallbackPlan(q)); setNote(tr('Ta séance sur mesure du jour est déjà faite : voici une séance prête.')); paywall?.('coach'); return }
      if (r.success && r.data.plan) { setPlan(r.data.plan); return }
      setPlan(fallbackPlan(q))
    } catch { setPlan(fallbackPlan(q)) } finally { setBusy(false) }
  }
  const total = plan ? Math.round(([...plan.warmup, ...plan.cooldown].reduce((a, s) => a + s.seconds, 0) + plan.main.reduce((a, s) => a + s.seconds * s.rounds, 0)) / 60) : 0
  return (
    <section className="card coach" aria-labelledby="coach-h">
      <div className="ti"><h2 id="coach-h">{tr('Ma coach sportive')}</h2>
        <InfoButton topic={tr('Coaching sportif')}><p>{tr('Choisis ton objectif, ton niveau, ta durée et ton lieu : ta coach te propose une séance adaptée. Aucune donnée de santé n’est demandée ni envoyée.')}</p><p>{tr('Arrête-toi en cas de douleur, et demande l’avis d’un médecin si tu reprends le sport après une longue pause.')}</p></InfoButton>
      </div>
      <div className="chips wrap" role="group" aria-label={tr('Objectif')}>{GOALS.map(([k, l]) => <button key={k} className="chip" aria-pressed={q.goal === k} onClick={() => setQ({ ...q0, goal: k })}>{tr(l)}</button>)}</div>
      <div className="row">
        <label className="fld">{tr('Niveau')}<select value={q.level} onChange={e => setQ({ ...q, level: e.target.value as CoachRequest['level'] })}><option value="debutante">{tr('Débutante')}</option><option value="intermediaire">{tr('Intermédiaire')}</option><option value="avancee">{tr('Avancée')}</option></select></label>
        <label className="fld">{tr('Durée')}<select value={q.minutes} onChange={e => setQ({ ...q, minutes: Number(e.target.value) })}>{[10, 15, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} minutes</option>)}</select></label>
        <label className="fld">{tr('Lieu')}<select value={q.place} onChange={e => setQ({ ...q, place: e.target.value as CoachRequest['place'] })}><option value="maison">{tr('Maison')}</option><option value="salle">{tr('Salle')}</option><option value="exterieur">{tr('Extérieur')}</option></select></label>
      </div>
      {band && <label className="chk"><input type="checkbox" checked={useAge} onChange={e => setUseAge(e.target.checked)} /> {tr('Adapter à mon âge')}</label>}
      <button className="btn" onClick={() => void go()} disabled={busy} aria-busy={busy}>{busy ? tr('Ta coach prépare ta séance…') : tr('Préparer ma séance')}</button>
      {note && <p className="mut" role="status">{note}</p>}
      {plan && (
        <div className="plan">
          <h3>{plan.title} <small className="mut">· environ {total} min</small></h3>
          {([[tr('Échauffement'), plan.warmup], [tr('Séance'), plan.main], [tr('Retour au calme'), plan.cooldown]] as const).map(([h, steps]) => (
            <div key={h}><h4>{h}</h4><ol className="ex-list">{steps.map((s, i) => {
              const ex = 'ex' in s ? exerciseById(s.ex) : undefined, en = !!i18n.language?.startsWith('en')
              return (
                <li key={i} className="ex-step">
                  {ex && <ExerciseFigure poses={ex.poses} label={(en ? ex.name.en : ex.name.fr) + ' : ' + tr('départ puis arrivée')} />}
                  <span><b>{ex && en ? ex.name.en : s.name}</b> · {mmss(s.seconds)}{'rounds' in s && s.rounds > 1 ? ' × ' + s.rounds : ''}<br /><small>{ex && en ? adapt(ex, q.level, q.ageBand ?? null, 'en').tip : s.detail}</small>
                    {ex && <details><summary>{tr('Comment faire')}</summary><ol>{(en ? ex.cues.en : ex.cues.fr).map((c, k) => <li key={k}>{c}</li>)}</ol></details>}</span>
                </li>
              )
            })}</ol></div>
          ))}
          <p className="tip">{plan.encouragement}</p>
        </div>
      )}
    </section>
  )
}
