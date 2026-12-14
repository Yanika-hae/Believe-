// Mascotte Believe : personnage original de style kawaii en couleur (crinière duveteuse orangée, grands yeux brillants à cils,
// joues rosées, museau crème, assise de face, grosses pattes arrière à coussinets roses), entourée de petites étoiles et de cœurs.
// Dessinée d'un seul tenant (la tête et la crinière reposent sur le poitrail ; bras attachés aux épaules ; queue reliée au corps).
// Elle grandit au fil du chemin (5 étapes : Ruth → Marthe et Marie → Débora → la femme vertueuse → Esther, couronnée 👑) : sa taille
// et sa crinière s'étoffent à chaque étape. 5 humeurs. Le moteur de rendu est isolé : un fichier d'illustrateur pourra la remplacer.
import type { ReactNode } from 'react'
import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { currentGender } from '../../features/gender/gender'

/** 5 humeurs du cahier des charges + 5 émotions pour la rendre vivante (danse, amour, surprise, fierté, clin d'œil). */
export type LionState = 'idle_welcome' | 'success_habit' | 'soft_encouragement' | 'focus_academy' | 'rest_evening' | 'dance' | 'love' | 'surprised' | 'proud' | 'wink' | 'working'
export const LION_STATES: readonly LionState[] = ['idle_welcome', 'success_habit', 'soft_encouragement', 'focus_academy', 'rest_evening']
export const LION_EMOTIONS: readonly LionState[] = ['dance', 'love', 'surprised', 'proud', 'wink']
export type Stage = 0 | 1 | 2 | 3 | 4

/** Prénom affiché dans les libellés accessibles (fixé par l'application à partir du choix de l'utilisatrice). */
let lionName = 'Grâce'
export const setLionName = (n: string) => { lionName = n }

/**
 * Humeur selon l'heure et l'avancement des habitudes du jour :
 * soir (≥ 21 h) ou Journée calme → repos ; toutes les habitudes faites → célébration ; hier manqué sans rien aujourd'hui → encouragement ; sinon → accueil.
 */
export function lionStateFor(o: { hour: number; done: number; total: number; missedYesterday: boolean; calm?: boolean }): LionState {
  if (o.hour >= 21 || o.hour < 5) return 'rest_evening'
  if (o.calm) return 'rest_evening'
  if (o.total > 0 && o.done >= o.total) return 'success_habit'
  if (o.missedYesterday && o.done === 0) return 'soft_encouragement'
  return 'idle_welcome'
}

/** Palette : contours brun chaud (pas d'encre noire), pelage doré, crinière orangée, rose doux. */
const C = {
  line: '#8C4A1C', mane: '#C4682A', maneMid: '#E08A3A', maneLight: '#F2B05A', fur: '#F6C978', furDark: '#E7A452', cream: '#FFF0D6',
  ear: '#F1A08F', pink: '#F29C93', nose: '#E07A6E', iris: '#8A4B1E', irisLight: '#E5A448', pupil: '#2A140A', blush: '#F7A4A0',
  gold: '#F6C643', goldDark: '#C9921B', ruby: '#E0283E', sapphire: '#2F6FE0', emerald: '#2FA36B', heart: '#E5344E', leaf: '#3E9B57',
}
/** Crinière plus sombre et plus fauve pour le parcours masculin. */
const MALE_MANE = { mane: '#8A4519', maneMid: '#B5622A', maneLight: '#D98A3E' }
/** Taille selon l'étape : le lionceau est petit, la reine occupe tout le cadre. */
const SCALE: Record<Stage, number> = { 0: 0.8, 1: 0.86, 2: 0.91, 3: 0.96, 4: 1 }
/** La crinière s'étoffe à chaque étape. */
const MANE: Record<Stage, number> = { 0: 0.86, 1: 0.91, 2: 0.95, 3: 1, 4: 1.05 }

/** Contour duveteux : touffes arrondies réparties autour d'une ellipse (crinière, collerette). */
function fluff(cx: number, cy: number, rx: number, ry: number, n: number, depth: number, rot = 0, from = 0, to = Math.PI * 2): string {
  const closed = to - from >= Math.PI * 2 - 1e-6
  const pt = (a: number, k: number) => `${(cx + Math.cos(a) * rx * k).toFixed(1)} ${(cy + Math.sin(a) * ry * k).toFixed(1)}`
  const step = (to - from) / n
  let d = 'M' + pt(from + rot, 1 - depth)
  for (let i = 0; i < n; i++) {
    const a0 = from + rot + i * step, a1 = a0 + step
    d += ` C${pt(a0 + step * 0.15, 1 + depth * 0.55)} ${pt(a0 + step * 0.75, 1 + depth * 0.75)} ${pt(a1, 1 - depth)}`
  }
  return closed ? d + 'Z' : d
}

/** Couronne façon 👑 : bandeau doré, cinq pointes terminées par des perles, rubis central et pierres de couleur. */
function Crown() {
  return (
    <g className="lion-crown">
      <path d="M54 30 L50 8 L64 18 L72 2 L80 16 L88 2 L96 18 L110 8 L106 30 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M54 30 L106 30 L104 38 L56 38 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="1.8" strokeLinejoin="round" />
      <g fill="#FFF3C4" stroke={C.goldDark} strokeWidth="1.2"><circle cx="50" cy="7" r="3.2" /><circle cx="72" cy="1.5" r="3.2" /><circle cx="88" cy="1.5" r="3.2" /><circle cx="110" cy="7" r="3.2" /></g>
      <path d="M80 15 l4 6 -4 6 -4 -6 z" fill={C.ruby} stroke={C.goldDark} strokeWidth="1" />
      <circle cx="80" cy="34" r="2.8" fill={C.ruby} /><circle cx="66" cy="34" r="2.3" fill={C.emerald} /><circle cx="94" cy="34" r="2.3" fill={C.emerald} />
      <circle cx="58" cy="34" r="1.8" fill={C.sapphire} /><circle cx="102" cy="34" r="1.8" fill={C.sapphire} />
      <path d="M58 24 L62 18" stroke="#FFF3C4" strokeWidth="1.6" strokeLinecap="round" opacity=".85" />
    </g>
  )
}

/**
 * Bras attaché à l'épaule : il part du flanc (à l'intérieur du corps), passe derrière la collerette et se termine par la patte.
 * Le bras est dessiné AVANT la tête, la patte APRÈS (elle reste devant).
 */
function Arm({ d, fill }: { d: string; fill: string }) {
  return (
    <g>
      <path d={d} fill="none" stroke={C.line} strokeWidth="15" strokeLinecap="round" />
      <path d={d} fill="none" stroke={fill} strokeWidth="12" strokeLinecap="round" />
    </g>
  )
}
/** Bras levés (salut, joie) et bras replié sur le cœur (encouragement) : épaule → coude → patte. */
const ARM = {
  R: 'M100 126 C112 122 122 112 128 100',
  L: 'M60 126 C48 122 38 112 32 100',
  heart: 'M106 120 C114 130 108 140 96 138',
}
/** Mouvement du bras ENTIER (bras + patte) autour de l'épaule : la patte ne se détache jamais. Absent en mouvement réduit. */
function Swing({ cx, cy, amp, dur }: { cx: number; cy: number; amp: number; dur: string }) {
  return <animateTransform attributeName="transform" type="rotate" values={`0 ${cx} ${cy}; ${amp} ${cx} ${cy}; 0 ${cx} ${cy}`} dur={dur} repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1; .45 0 .55 1" />
}
const SHOULDER = { R: [100, 126], L: [60, 126] } as const
/** Patte levée : paume tournée vers nous, coussinet et trois doigts roses. */
function Paw({ x, y, cls, children }: { x: number; y: number; cls: string; children?: ReactNode }) {
  return (
    <g className={cls}>
      {children}
      <ellipse cx={x} cy={y} rx="11" ry="10.5" fill={C.cream} stroke={C.line} strokeWidth="1.6" />
      <ellipse cx={x} cy={y + 2.5} rx="5.2" ry="4.2" fill={C.pink} />
      <circle cx={x - 5.2} cy={y - 4.5} r="2.2" fill={C.pink} /><circle cx={x} cy={y - 6.5} r="2.2" fill={C.pink} /><circle cx={x + 5.2} cy={y - 4.5} r="2.2" fill={C.pink} />
    </g>
  )
}
/** Grosse patte arrière vue de dessous (comme assise), coussinets roses. */
function Foot({ x, flip }: { x: number; flip?: boolean }) {
  const s = flip ? -1 : 1
  return (
    <g>
      <ellipse cx={x} cy="160" rx="19" ry="16" fill="url(#footG)" stroke={C.line} strokeWidth="1.8" transform={`rotate(${s * -8} ${x} 160)`} />
      <ellipse cx={x + s * 1} cy="164" rx="8" ry="6.5" fill={C.pink} />
      <circle cx={x - 7} cy="153" r="3" fill={C.pink} /><circle cx={x} cy="150.5" r="3" fill={C.pink} /><circle cx={x + 7} cy="153" r="3" fill={C.pink} />
    </g>
  )
}
/** Petite étoile à quatre branches (étincelle) et petit cœur, décor autour de la mascotte. */
const spark = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`
const heartAt = (x: number, y: number, k: number) => `M${x} ${y + 4 * k} C${x - 6 * k} ${y} ${x - 4 * k} ${y - 5 * k} ${x} ${y - 2 * k} C${x + 4 * k} ${y - 5 * k} ${x + 6 * k} ${y} ${x} ${y + 4 * k}Z`

export function Lion({ state, size = 120, decorative = false, stage = 0, look }: { look?: 'm' | 'f'; state: LionState; size?: number; decorative?: boolean; stage?: Stage }) {
  const { t } = useTranslation()
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const g = (n: string) => n + id
  const sleep = state === 'rest_evening', cheer = state === 'success_habit', dance = state === 'dance', love = state === 'love', surprised = state === 'surprised', proud = state === 'proud', wink = state === 'wink'
  const soft = state === 'soft_encouragement', focus = state === 'focus_academy', working = state === 'working'
  const male = (look ?? currentGender()) === 'm'
  const mc = male ? MALE_MANE : C
  /** happy : les deux bras en l'air ; raised : bras droit levé ; hug : bras replié sur le cœur. */
  const happy = cheer || dance
  const k = SCALE[stage], m = MANE[stage] * (male ? 1.1 : 1)
  const raised = state === 'idle_welcome' || happy || wink
  const hug = soft || love
  const joyEyes = happy || proud
  const still = (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced')
  const swingR = still ? null : dance ? <Swing cx={SHOULDER.R[0]} cy={SHOULDER.R[1]} amp={-26} dur=".55s" /> : cheer ? <Swing cx={SHOULDER.R[0]} cy={SHOULDER.R[1]} amp={-8} dur=".7s" /> : state === 'idle_welcome' || wink ? <Swing cx={SHOULDER.R[0]} cy={SHOULDER.R[1]} amp={-14} dur="1.2s" /> : null
  const swingL = still || !happy ? null : dance ? <Swing cx={SHOULDER.L[0]} cy={SHOULDER.L[1]} amp={26} dur=".55s" /> : <Swing cx={SHOULDER.L[0]} cy={SHOULDER.L[1]} amp={8} dur=".7s" />
  const deco = size >= 80 // étoiles et cœurs seulement quand la mascotte est assez grande pour qu'on les voie
  const armFill = `url(#${g('body')})`
  // Le regard suit le doigt ou la souris (seulement pour les grandes mascottes, jamais en mouvement réduit).
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (still || !deco) return
    const look = (e: PointerEvent) => {
      const el = svg.current
      if (!el) return
      const r = el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.4), d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 160)
      el.style.setProperty('--lx', ((dx / d) * 3 * f).toFixed(1) + 'px'); el.style.setProperty('--ly', ((dy / d) * 2.5 * f).toFixed(1) + 'px')
    }
    // Elle réagit à ce que tu fais : un hochement quand tu écris, un petit sursaut quand on la touche.
    let t = 0
    const react = (cls: string, ms: number) => { const el = svg.current; if (!el) return; el.classList.add(cls); clearTimeout(t); t = window.setTimeout(() => el.classList.remove(cls), ms) }
    const typed = (e: Event) => { if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) react('lion-nod', 420) }
    const poke = (e: PointerEvent) => { look(e); if (e.target instanceof Node && svg.current?.contains(e.target)) react('lion-poke', 520) }
    addEventListener('pointermove', look, { passive: true }); addEventListener('pointerdown', poke, { passive: true }); addEventListener('input', typed, true)
    return () => { removeEventListener('pointermove', look); removeEventListener('pointerdown', poke); removeEventListener('input', typed, true); clearTimeout(t) }
  }, [still, deco])
  const labelKey = male && (focus || surprised || proud) ? `${state}_m` : state
  return (
    <svg ref={svg} className={'lion lion--' + state + ' stage-' + stage} width={size} height={Math.round(size * 1.125)} viewBox="0 0 160 180"
      role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : t(`lion.${labelKey}` as 'lion.wink', { name: lionName })}>
      <defs>
        <radialGradient id={g('face')} cx="50%" cy="38%" r="70%"><stop offset="0" stopColor="#FBDC9A" /><stop offset=".65" stopColor={C.fur} /><stop offset="1" stopColor={C.furDark} /></radialGradient>
        <linearGradient id={g('body')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.fur} /><stop offset="1" stopColor={C.furDark} /></linearGradient>
        <radialGradient id={g('mane')} cx="50%" cy="45%" r="60%"><stop offset="0" stopColor={mc.maneLight} /><stop offset=".6" stopColor={mc.maneMid} /><stop offset="1" stopColor={mc.mane} /></radialGradient>
        <radialGradient id={g('iris')} cx="50%" cy="72%" r="65%"><stop offset="0" stopColor={C.irisLight} /><stop offset=".6" stopColor={C.iris} /><stop offset="1" stopColor={C.pupil} /></radialGradient>
        <linearGradient id={g('ruff')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mc.mane} /><stop offset=".55" stopColor={mc.maneMid} /><stop offset="1" stopColor={mc.maneLight} /></linearGradient>
        <radialGradient id="footG" cx="50%" cy="40%" r="70%"><stop offset="0" stopColor="#FFF4E2" /><stop offset="1" stopColor="#F4D7AE" /></radialGradient>
      </defs>
      {deco && (
        <g className="lion-sparkles">
          <path d={spark(18, 40, 6)} fill="#FFE08A" /><path d={spark(146, 58, 5)} fill="#FFE08A" /><path d={spark(140, 18, 3.5)} fill="#FFF3C4" />
          <path d={heartAt(20, 92, 1.2)} fill="#F7A4B8" /><path d={heartAt(144, 104, 1)} fill="#F28FA8" />
          <circle cx="30" cy="20" r="2" fill="#B9A8F5" /><circle cx="150" cy="140" r="2.2" fill="#8FD8C1" /><circle cx="10" cy="130" r="1.8" fill="#F5C451" />
        </g>
      )}
      <g transform={`translate(${80 - 80 * k} ${180 - 180 * k}) scale(${k})`}>
        <g className="lion-all">
          {/* ombre douce au sol */}
          <ellipse cx="80" cy="174" rx="62" ry="5" fill="#8C4A1C" opacity=".12" />
          {/* queue reliée à l'arrière-train droit, pompon brun */}
          <g className="lion-tail">
            <path d="M112 166 C134 174 152 168 148 148" fill="none" stroke={C.line} strokeWidth="9" strokeLinecap="round" />
            <path d="M112 166 C134 174 152 168 148 148" fill="none" stroke={C.furDark} strokeWidth="6.5" strokeLinecap="round" />
            <path d={fluff(148, 144, 8, 9, 6, 0.25)} fill={C.mane} stroke={C.line} strokeWidth="1.4" strokeLinejoin="round" />
          </g>
          {/* corps assis, rond ; poitrail crème */}
          <path d="M44 170 C38 138 52 104 80 102 C108 104 122 138 116 170 Z" fill={armFill} stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M64 118 C66 140 72 154 80 160 C88 154 94 140 96 118 Z" fill={C.cream} />
          {/* pattes avant (une se lève pour saluer ou célébrer : elle quitte alors le sol, jamais de membre en trop) */}
          {!happy && (
            <g>
              <path d="M67 128 C65 144 65 156 66 166" fill="none" stroke={C.line} strokeWidth="15" strokeLinecap="round" />
              <path d="M67 128 C65 144 65 156 66 166" fill="none" stroke={C.fur} strokeWidth="12" strokeLinecap="round" />
              <ellipse cx="66" cy="168" rx="10.5" ry="7" fill={C.cream} stroke={C.line} strokeWidth="1.6" />
              <path d="M62 170 l0 -4 M66 171 l0 -4 M70 170 l0 -4" stroke={C.line} strokeWidth="1.2" strokeLinecap="round" />
            </g>
          )}
          {!raised && !hug && (
            <g>
              <path d="M93 128 C95 144 95 156 94 166" fill="none" stroke={C.line} strokeWidth="15" strokeLinecap="round" />
              <path d="M93 128 C95 144 95 156 94 166" fill="none" stroke={C.fur} strokeWidth="12" strokeLinecap="round" />
              <ellipse cx="94" cy="168" rx="10.5" ry="7" fill={C.cream} stroke={C.line} strokeWidth="1.6" />
              <path d="M90 170 l0 -4 M94 171 l0 -4 M98 170 l0 -4" stroke={C.line} strokeWidth="1.2" strokeLinecap="round" />
            </g>
          )}
          {/* grosses pattes arrière, coussinets visibles */}
          <Foot x={38} /><Foot x={122} flip />
          {/* bras attachés aux épaules (derrière la collerette) */}
          {raised && <g className="lion-arm R"><Arm d={ARM.R} fill={C.fur} />{swingR}</g>}
          {happy && <g className="lion-arm L"><Arm d={ARM.L} fill={C.fur} />{swingL}</g>}
          {hug && <g className="lion-arm H"><Arm d={ARM.heart} fill={C.fur} /></g>}
          {/* tête : crinière, oreilles, visage */}
          <g className="lion-head">
            <g transform={`translate(${80 - 80 * m} ${64 - 64 * m}) scale(${m})`}>
              <path d={fluff(80, 64, 60, 57, 18, 0.13, 0.1)} fill={mc.mane} stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
              <path d={fluff(80, 66, 52, 49, 15, 0.12, 0.35)} fill={`url(#${g('mane')})`} />
              {/* collerette sous le menton, qui repose sur le poitrail (aucun vide au cou) */}
              <path d={fluff(80, 98, 36, 32, 11, 0.16, 0, 0.12, Math.PI - 0.12) + ' Z'} fill={`url(#${g('ruff')})`} stroke={C.line} strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M70 112 q2 8 0 14 M80 114 q2 9 0 16 M90 112 q-2 8 0 14" fill="none" stroke="#F9C77A" strokeWidth="1.8" strokeLinecap="round" opacity=".7" />
              <path d="M58 40 q6 -8 12 -2 M92 38 q8 -6 12 2 M44 70 q-4 8 0 14 M116 70 q4 8 0 14" fill="none" stroke="#F9C77A" strokeWidth="2" strokeLinecap="round" opacity=".75" />
            </g>
            {/* oreilles rondes, intérieur rose */}
            <g className="lion-ear L"><ellipse cx="47" cy="40" rx="13" ry="13" fill={`url(#${g('face')})`} stroke={C.line} strokeWidth="1.7" /><ellipse cx="48" cy="42" rx="7.5" ry="7.5" fill={C.ear} /></g>
            <g className="lion-ear R"><ellipse cx="113" cy="40" rx="13" ry="13" fill={`url(#${g('face')})`} stroke={C.line} strokeWidth="1.7" /><ellipse cx="112" cy="42" rx="7.5" ry="7.5" fill={C.ear} /></g>
            {/* visage rond */}
            <path d="M46 70 C45 48 60 36 80 36 C100 36 115 48 114 70 C114 92 99 104 80 104 C61 104 46 92 46 70 Z" fill={`url(#${g('face')})`} stroke={C.line} strokeWidth="1.8" />
            {/* sourcils */}
            <g fill="none" stroke={C.line} strokeWidth={male ? 3 : 2} strokeLinecap="round">
              <path d={surprised ? 'M55 49 Q62 44 69 48' : soft ? 'M55 55 Q62 51 69 55' : focus ? 'M55 57 L69 55' : 'M55 54 Q62 50 69 53'} />
              <path d={surprised ? 'M105 49 Q98 44 91 48' : soft ? 'M105 55 Q98 51 91 55' : focus ? 'M105 57 L91 55' : 'M105 54 Q98 50 91 53'} />
            </g>
            {/* yeux : grands, brillants, avec cils */}
            {sleep ? (
              <g fill="none" stroke={C.line} strokeWidth="2.6" strokeLinecap="round"><path d="M52 72 Q62 80 72 72" /><path d="M88 72 Q98 80 108 72" /><path d="M52 72 l-4 -2 M108 72 l4 -2" /></g>
            ) : joyEyes ? (
              <g fill="none" stroke={C.line} strokeWidth="3" strokeLinecap="round"><path d="M52 74 Q62 62 72 74" /><path d="M88 74 Q98 62 108 74" /></g>
            ) : love ? (
              <g className="lion-loveeyes">{[62, 98].map(cx => <path key={cx} d={heartAt(cx, 71, 2.6)} fill="#E8435E" stroke={C.line} strokeWidth="1.2" />)}<circle cx="59" cy="67" r="1.6" fill="#fff" /><circle cx="95" cy="67" r="1.6" fill="#fff" /></g>
            ) : surprised ? (
              <g className="lion-eyes">{[62, 98].map(cx => <g key={cx}><circle cx={cx} cy="70" r="12" fill="#fff" stroke={C.line} strokeWidth="1.6" /><circle cx={cx} cy="71" r="5.5" fill={C.pupil} /><circle cx={cx + 2} cy="68.5" r="1.8" fill="#fff" /></g>)}</g>
            ) : (
              <g className="lion-eyes">
                {(wink ? [62] : [62, 98]).map(cx => (
                  <g key={cx}>
                    <ellipse cx={cx} cy="71" rx="11.5" ry={focus || working ? 9.5 : male ? 11.5 : 13} fill={C.pupil} />
                    <g className="lion-gaze">
                      <ellipse cx={cx} cy="72" rx="9.8" ry={focus || working ? 8 : male ? 9.8 : 11.2} fill={`url(#${g('iris')})`} />
                      <ellipse cx={cx} cy="73" rx="5" ry={focus || working ? 4.5 : male ? 5.5 : 6.5} fill={C.pupil} />
                      <circle cx={cx + 3.8} cy="65.5" r="4.3" fill="#fff" />
                      <circle cx={cx - 3.8} cy="77" r="2" fill="#fff" />
                      <circle cx={cx + 4} cy="76" r="1" fill="#FFE9B8" /><circle cx={cx - 5} cy="70" r=".9" fill="#FFE9B8" />
                    </g>
                  </g>
                ))}
                {wink && <path d="M88 72 Q98 64 108 72" fill="none" stroke={C.line} strokeWidth="3" strokeLinecap="round" />}
                {/* cils au coin extérieur */}
                {!male && <path d="M51 64 l-5 -3 M51.5 67.5 l-5 -1 M109 64 l5 -3 M108.5 67.5 l5 -1" stroke={C.pupil} strokeWidth="1.8" strokeLinecap="round" />}
              </g>
            )}
            {/* joues rosées et paillettes */}
            <ellipse cx="51" cy="87" rx="8" ry="5" fill={C.blush} opacity=".7" />
            <ellipse cx="109" cy="87" rx="8" ry="5" fill={C.blush} opacity=".7" />
            <g fill="#fff" opacity=".85"><circle cx="48" cy="86" r=".9" /><circle cx="52" cy="88.5" r=".8" /><circle cx="54" cy="85.5" r=".7" /><circle cx="106" cy="86" r=".9" /><circle cx="110" cy="88.5" r=".8" /><circle cx="112" cy="85.5" r=".7" /></g>
            {/* museau crème, nez rose, moustaches */}
            <path d="M66 92 C66 83 74 81 80 83 C86 81 94 83 94 92 C94 100 87 104 80 104 C73 104 66 100 66 92 Z" fill={C.cream} />
            <path d="M74 85 Q80 81 86 85 Q85 91 80 92 Q75 91 74 85 Z" fill={C.nose} stroke={C.line} strokeWidth="1.2" />
            <ellipse cx="78" cy="85.5" rx="1.8" ry="1" fill="#fff" opacity=".7" />
            {surprised
              ? <ellipse cx="80" cy="99" rx="4" ry="5" fill="#B93A4B" stroke={C.line} strokeWidth="1.5" />
              : wink
              ? <g><path d="M72 95 Q80 104 88 95 Z" fill="#B93A4B" stroke={C.line} strokeWidth="1.5" strokeLinejoin="round" /><path d="M78 99 q3 6 6 0" fill="#F08A97" stroke={C.line} strokeWidth="1" /></g>
              : happy || proud
              ? <path d="M72 96 Q80 106 88 96 Z" fill="#B93A4B" stroke={C.line} strokeWidth="1.5" strokeLinejoin="round" />
              : <path d={soft ? 'M74 98 Q80 100 86 98' : 'M80 92 L80 95 M73 95 Q76.5 99 80 95 Q83.5 99 87 95'} fill="none" stroke={C.line} strokeWidth="1.7" strokeLinecap="round" />}
            <g fill={C.line} opacity=".5"><circle cx="71" cy="93" r=".8" /><circle cx="69" cy="96" r=".8" /><circle cx="89" cy="93" r=".8" /><circle cx="91" cy="96" r=".8" /></g>
            <g stroke="#FFF7EA" strokeWidth="1" strokeLinecap="round" opacity=".9"><path d="M66 93 L50 91 M66 97 L51 99 M94 93 L110 91 M94 97 L109 99" /></g>
            {focus && <g fill="none" stroke={C.line} strokeWidth="2"><circle cx="62" cy="71" r="15" /><circle cx="98" cy="71" r="15" /><path d="M77 70 L83 70" /></g>}
            {/* attributs d'étape */}
            {stage >= 1 && stage < 4 && <path className="lion-heart" d="M80 116 c-3 -5 -10 -2.5 -8.5 3 c1 4 8.5 8.5 8.5 8.5 s7.5 -4.5 8.5 -8.5 c1.5 -5.5 -5.5 -8 -8.5 -3 z" fill={C.heart} stroke={C.line} strokeWidth="1.3" />}
            {stage === 2 && <path d="M112 22 q8 -2 10 6 q-8 2 -10 -6 z M116 30 q8 0 8 8 q-8 0 -8 -8 z" fill={C.leaf} stroke="#2A6E3C" strokeWidth="1" />}
            {stage === 3 && (
              <g>
                <path d="M58 34 Q80 22 102 34" fill="none" stroke={C.gold} strokeWidth="3.5" strokeLinecap="round" />
                <path d="M74 30 L80 17 L86 30 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="1.4" strokeLinejoin="round" />
                <circle cx="80" cy="25" r="2.4" fill={C.sapphire} />
              </g>
            )}
            {stage === 4 && <><path className="lion-heart" d="M80 116 c-3 -5 -10 -2.5 -8.5 3 c1 4 8.5 8.5 8.5 8.5 s7.5 -4.5 8.5 -8.5 c1.5 -5.5 -5.5 -8 -8.5 -3 z" fill={C.heart} stroke={C.line} strokeWidth="1.3" /><Crown /></>}
          </g>
          {raised && <Paw x={128} y={96} cls="lion-paw R">{swingR}</Paw>}
          {happy && <Paw x={32} y={96} cls="lion-paw L">{swingL}</Paw>}
          {hug && <g className="lion-pawheart"><ellipse cx="95" cy="137" rx="10" ry="8" fill={C.cream} stroke={C.line} strokeWidth="1.6" /><path d="M90 135 l0 4 M95 134 l0 4 M100 135 l0 4" stroke={C.line} strokeWidth="1.2" strokeLinecap="round" /></g>}
          {focus && (
            <g className="lion-book">
              <path d="M56 140 L80 146 L104 140 L104 162 L80 168 L56 162 Z" fill="#fff" stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M80 146 L80 168" stroke={C.line} strokeWidth="1.6" />
              <path d="M62 148 L76 151 M62 154 L76 157 M84 151 L98 148 M84 157 L98 154" stroke="#9AA0B5" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          )}
          {working && (
            <g className="lion-desk">
              <path d="M46 146 H114 L120 166 H40 Z" fill="#2B2F4A" stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M54 152 H106 M50 159 H110" stroke="#9AA0C8" strokeWidth="2.4" strokeDasharray="5 3" strokeLinecap="round" />
              <ellipse className="lion-type L" cx="66" cy="150" rx="9" ry="6.5" fill={C.cream} stroke={C.line} strokeWidth="1.5" />
              <ellipse className="lion-type R" cx="94" cy="150" rx="9" ry="6.5" fill={C.cream} stroke={C.line} strokeWidth="1.5" />
            </g>
          )}
          {working && <g className="lion-think" fill="#8B7BD8"><circle cx="124" cy="30" r="3.5" /><circle cx="136" cy="22" r="4.2" /><circle cx="150" cy="14" r="5" /></g>}
          {sleep && <g className="lion-z" fill="none" stroke="#8B7BD8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M124 22 h10 l-10 10 h10" /><path d="M138 6 h7 l-7 7 h7" /></g>}
        </g>
      </g>
      {dance && (
        <g className="lion-fx lion-notes" fill="#8B7BD8">
          <path d="M22 60 v-14 l10 -3 v14" fill="none" stroke="#8B7BD8" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="19.5" cy="60" r="3.2" /><circle cx="29.5" cy="57" r="3.2" />
          <path d="M138 34 v-13" stroke="#E07AA8" strokeWidth="2.4" /><circle cx="135.5" cy="34" r="3.2" fill="#E07AA8" /><path d="M138 21 q6 2 6 7" fill="none" stroke="#E07AA8" strokeWidth="2.2" />
        </g>
      )}
      {love && (
        <g className="lion-fx lion-hearts"><path d={heartAt(26, 50, 1.8)} fill="#F0607E" /><path d={heartAt(138, 40, 1.4)} fill="#F7A4B8" /><path d={heartAt(132, 80, 1.1)} fill="#E8435E" /></g>
      )}
      {surprised && <g className="lion-fx lion-bang" stroke="#F5A623" strokeWidth="3" strokeLinecap="round"><path d="M138 20 l-4 14 M148 28 l-10 10 M126 18 l0 12" /></g>}
      {proud && <g className="lion-fx lion-burst" fill="#FFD66B">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <path key={i} d={spark(80 + Math.cos(i * Math.PI / 4) * 70, 70 + Math.sin(i * Math.PI / 4) * 62, i % 2 ? 3.5 : 5.5)} />)}</g>}
      {happy && (
        <g className="lion-confetti">
          <rect x="14" y="30" width="8" height="8" rx="2" fill="#F5C451" />
          <circle cx="144" cy="44" r="5" fill="#34D399" />
          <rect x="136" y="88" width="7" height="7" rx="2" fill="#F472B6" transform="rotate(20 139 91)" />
          <circle cx="18" cy="92" r="4.5" fill="#60A5FA" />
          <rect x="30" y="6" width="6" height="10" rx="2" fill="#A78BFA" transform="rotate(-25 33 11)" />
        </g>
      )}
    </svg>
  )
}

/** La mascotte qui parle : bulle de dialogue. Si `onOpen` est fourni, la toucher ouvre son chemin de croissance. */
export function LionSays({ state, children, size = 96, stage = 0, onOpen, label }: { state: LionState; children: ReactNode; size?: number; stage?: Stage; onOpen?: () => void; label?: string }) {
  return (
    <div className="lion-says">
      {onOpen
        ? <button type="button" className="lion-tap" aria-label={label} onClick={onOpen}><Lion state={state} size={size} stage={stage} decorative /></button>
        : <Lion state={state} size={size} stage={stage} />}
      <p className="bubble">{children}</p>
    </div>
  )
}
