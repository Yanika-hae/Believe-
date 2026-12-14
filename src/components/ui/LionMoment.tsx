// Interventions de la lionne dans toute l'application (façon compagnon d'apprentissage) :
//  - bulle éphémère après une action (« Bien joué ! ») ;
//  - célébration plein écran d'une journée complète (une fois par jour) ;
//  - « je grandis ! » à chaque nouveau palier (lionceau → jeune lionne → lionne → reine).
// N'importe quel écran déclenche ces moments par un événement du navigateur ; un seul composant les affiche.
import { useEffect, useState } from 'react'
import { Lion, type LionState, type Stage } from './Lion'
import { stagesFor } from '../../features/lioness/growth'
import { currentGender } from '../../features/gender/gender'

const EVENT = 'believe:lion'
type Detail =
  | { kind: 'say'; text: string; state: LionState; ms?: number }
  | { kind: 'day'; day: string }
  | { kind: 'level'; stage: Stage }

let lastDay = ''
let currentStage: Stage = 0
/** Palier affiché par les bulles et moments (mis à jour par l'application). */
export const setLionStage = (s: Stage) => { currentStage = s }

const send = (d: Detail) => dispatchEvent(new CustomEvent<Detail>(EVENT, { detail: d }))

/** Petite bulle de la lionne, quelques secondes, au-dessus de la barre du bas. */
export function lionSay(text: string, state: LionState = 'dance', ms?: number): void { send({ kind: 'say', text, state, ms }) }

/** Journée complète : célébrée une seule fois par jour. */
export function celebrateDay(day: string): void {
  if (lastDay === day) return
  lastDay = day
  send({ kind: 'day', day })
}

export function celebrateLevel(stage: Stage): void { send({ kind: 'level', stage }) }

/** Vrai quand ce changement fait passer la journée à « toutes les habitudes faites ». */
export const completesDay = (habitIds: readonly string[], before: readonly string[], after: readonly string[]): boolean => {
  const ids = new Set(habitIds), n = (l: readonly string[]) => l.filter(x => ids.has(x)).length
  return ids.size > 0 && n(after) >= ids.size && n(before) < ids.size
}

export function LionMoment() {
  const [big, setBig] = useState<Extract<Detail, { kind: 'day' | 'level' }> | null>(null)
  const [say, setSay] = useState<Extract<Detail, { kind: 'say' }> | null>(null)
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<Detail>).detail
      if (d.kind === 'say') setSay(d); else { setSay(null); setBig(d) }
    }
    addEventListener(EVENT, on)
    return () => removeEventListener(EVENT, on)
  }, [])
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(null), say.ms ?? 2600); return () => clearTimeout(t) }, [say])
  useEffect(() => { if (!big) return; const t = setTimeout(() => setBig(null), big.kind === 'level' ? 5000 : 3200); return () => clearTimeout(t) }, [big])
  return (
    <>
      {say && (
        <div className="lion-toast" role="status" aria-live="polite">
          <Lion state={say.state} size={54} stage={currentStage} decorative />
          <p className="bubble">{say.text}</p>
        </div>
      )}
      {big && (
        <div className="lion-moment" role="status" aria-live="polite" onClick={() => setBig(null)}>
          <div className="card">
            <Lion state={big.kind === 'level' ? 'proud' : 'dance'} size={150} stage={big.kind === 'level' ? big.stage : currentStage} />
            {big.kind === 'day'
              ? <p>Journée complète ! Toutes vos habitudes sont faites.</p>
              : <><p>Je grandis grâce à toi !</p><p className="mut" style={{ fontWeight: 600, fontSize: '1rem', marginTop: 0 }}>Nouvelle étape : {stagesFor(currentGender())[big.stage].name}, {stagesFor(currentGender())[big.stage].virtue.toLowerCase()}.</p></>}
            <button className="btn" onClick={() => setBig(null)}>Continuer</button>
          </div>
        </div>
      )}
    </>
  )
}
