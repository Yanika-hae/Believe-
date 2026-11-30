// Moments du Lion (façon compagnon d'apprentissage) : une courte célébration plein écran quand toutes les habitudes du jour sont faites.
// Déclenchée par un événement du navigateur : n'importe quel écran peut l'appeler, une seule fois par jour.
import { useEffect, useState } from 'react'
import { Lion } from './Lion'

const EVENT = 'believe:lion-moment'
let lastDay = ''

/** Annonce une journée complète ; sans effet si elle a déjà été célébrée aujourd'hui (ou si le mouvement est réduit : message seul). */
export function celebrateDay(day: string): void {
  if (lastDay === day) return
  lastDay = day
  dispatchEvent(new CustomEvent(EVENT, { detail: { day } }))
}

/** Vrai quand ce changement fait passer la journée à « toutes les habitudes faites ». */
export const completesDay = (habitIds: readonly string[], before: readonly string[], after: readonly string[]): boolean => {
  const ids = new Set(habitIds), n = (l: readonly string[]) => l.filter(x => ids.has(x)).length
  return ids.size > 0 && n(after) >= ids.size && n(before) < ids.size
}

export function LionMoment() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setOpen(true)
    addEventListener(EVENT, on)
    return () => removeEventListener(EVENT, on)
  }, [])
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => setOpen(false), 3200)
    return () => clearTimeout(t)
  }, [open])
  if (!open) return null
  return (
    <div className="lion-moment" role="status" aria-live="polite" onClick={() => setOpen(false)}>
      <div className="card">
        <Lion state="success_habit" size={150} />
        <p>Journée complète ! Toutes vos habitudes sont faites.</p>
        <button className="btn" onClick={() => setOpen(false)}>Continuer</button>
      </div>
    </div>
  )
}
