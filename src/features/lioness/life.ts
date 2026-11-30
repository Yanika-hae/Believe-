// La mascotte est vivante : de temps en temps, elle joue spontanément une émotion (clin d'œil, danse, cœurs, surprise),
// puis revient à son humeur du moment. Jamais pendant son sommeil, jamais en mouvement réduit, jamais onglet caché.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { LionState } from '../../components/ui/Lion'

const SPONTANEOUS: readonly LionState[] = ['wink', 'dance', 'love', 'surprised', 'wink', 'love']
const reducedMotion = () => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.dataset.motion === 'reduced'

export function useLionLife(base: LionState, opts: { every?: [number, number]; hold?: number } = {}): { state: LionState; poke: (e: LionState) => void } {
  const [over, setOver] = useState<LionState | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [min, max] = opts.every ?? [11000, 17000], hold = opts.hold ?? 2600
  const poke = useCallback((e: LionState) => {
    clearTimeout(timer.current); setOver(e)
    timer.current = setTimeout(() => setOver(null), hold)
  }, [hold])
  useEffect(() => {
    if (base === 'rest_evening') return
    let t: ReturnType<typeof setTimeout>
    const next = () => {
      t = setTimeout(() => {
        if (!document.hidden && !reducedMotion()) poke(SPONTANEOUS[Math.floor(Math.random() * SPONTANEOUS.length)])
        next()
      }, min + Math.random() * (max - min))
    }
    next()
    return () => { clearTimeout(t); clearTimeout(timer.current) }
  }, [base, min, max, poke])
  return { state: over ?? base, poke }
}
