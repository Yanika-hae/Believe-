// Figure d'un exercice : bonhomme original (traits arrondis) qui alterne entre la posture de départ et celle d'arrivée.
// Aucune image tierce. Mouvement réduit : la figure s'arrête sur la posture d'arrivée (les deux postures restent lisibles via le texte).
import { useEffect, useState } from 'react'
import type { Pose, Pt } from '../../../supabase/functions/_shared/exercises'

const j = (p: Pt) => p[0] + ' ' + p[1]
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

/** Dessin d'une posture en SVG (boîte 100 × 100). */
export function PoseSvg({ pose, color = 'currentColor' }: { pose: Pose; color?: string }) {
  const m = mid(pose.neck, pose.hip), a = pose.arch ?? 0
  const torso = `M${j(pose.neck)} Q${m[0]} ${m[1] - a * 2} ${j(pose.hip)}`
  const limb = (a: Pt, b: Pt, c: Pt) => `M${j(a)} L${j(b)} L${j(c)}`
  return (
    <g fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="92" x2="96" y2="92" strokeWidth="2" opacity=".35" />
      <path d={limb(pose.hip, pose.lk, pose.lf)} /><path d={limb(pose.hip, pose.rk, pose.rf)} opacity=".75" />
      <path d={torso} />
      <path d={limb(pose.neck, pose.le, pose.lh)} /><path d={limb(pose.neck, pose.re, pose.rh)} opacity=".75" />
      <circle cx={pose.head[0]} cy={pose.head[1]} r="7" fill={color} stroke="none" />
    </g>
  )
}

const reduced = () => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced')

export default function ExerciseFigure({ poses, label, size = 96 }: { poses: readonly [Pose, Pose]; label: string; size?: number }) {
  const [i, setI] = useState(reduced() ? 1 : 0)
  useEffect(() => {
    if (reduced()) return
    const t = setInterval(() => setI(n => 1 - n), 900)
    return () => clearInterval(t)
  }, [])
  return (
    <svg className="ex-fig" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label}>
      <PoseSvg pose={poses[i]} />
    </svg>
  )
}
