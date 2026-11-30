// Mascotte : la lionne Believe. Personnage original de style « lionceau kawaii » (tête ronde, grands yeux verts brillants, poitrail crème duveteux,
// assise de face, queue à pompon), dessiné d'un seul tenant (la tête repose sur le poitrail : aucun vide au cou), animé en CSS.
// Elle grandit au fil du chemin (5 étapes : Ruth → Marthe et Marie → Débora → la femme vertueuse → Esther, couronnée) et a 5 humeurs.
// Le moteur de rendu est isolé : un fichier Rive/Lottie d'illustrateur pourra la remplacer sans changer les écrans.
import type { ReactNode } from 'react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

export type LionState = 'idle_welcome' | 'success_habit' | 'soft_encouragement' | 'focus_academy' | 'rest_evening'
export const LION_STATES: readonly LionState[] = ['idle_welcome', 'success_habit', 'soft_encouragement', 'focus_academy', 'rest_evening']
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

const C = { line: '#8A5428', inner: '#9C5A2C', cream: '#FCEBD0', pink: '#E98A8C', iris: '#4FAE5E', irisDark: '#1F6B33', pupil: '#16100C', blush: '#F3A19B', tuft: '#7A4219', gold: '#F6C643', goldDark: '#C9921B', ruby: '#E0283E', sapphire: '#2F6FE0', heart: '#E5344E', leaf: '#3E9B57' }
/** Taille selon l'étape : le lionceau est petit, la reine occupe tout le cadre. */
const SCALE: Record<Stage, number> = { 0: 0.78, 1: 0.85, 2: 0.9, 3: 0.95, 4: 1 }

/** Couronne façon 👑 : bandeau doré, cinq pointes terminées par des perles, pierres rouges et bleues. */
function Crown() {
  return (
    <g className="lion-crown">
      <path d="M54 36 L50 14 L64 24 L72 8 L80 22 L88 8 L96 24 L110 14 L106 36 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M54 36 L106 36 L104 44 L56 44 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="1.8" strokeLinejoin="round" />
      <g fill="#FFF3C4" stroke={C.goldDark} strokeWidth="1.2"><circle cx="50" cy="13" r="3.2" /><circle cx="72" cy="7" r="3.2" /><circle cx="88" cy="7" r="3.2" /><circle cx="110" cy="13" r="3.2" /></g>
      <circle cx="80" cy="21" r="3.4" fill={C.ruby} stroke={C.goldDark} strokeWidth="1" />
      <circle cx="80" cy="40" r="3" fill={C.ruby} /><circle cx="66" cy="40" r="2.4" fill={C.sapphire} /><circle cx="94" cy="40" r="2.4" fill={C.sapphire} />
      <path d="M58 30 L62 24" stroke="#FFF3C4" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
    </g>
  )
}

/**
 * Bras attaché à l'épaule : il part du flanc (à l'intérieur du corps), passe derrière la joue et se termine par la patte.
 * Le bras est dessiné AVANT la tête (l'épaule est cachée sous la joue, comme sur un vrai lionceau), la patte APRÈS (elle reste devant).
 */
const FUR_ARM = '#EDB066'
function Arm({ d }: { d: string }) {
  return (
    <g>
      <path d={d} fill="none" stroke={C.line} strokeWidth="15" strokeLinecap="round" />
      <path d={d} fill="none" stroke={FUR_ARM} strokeWidth="12" strokeLinecap="round" />
    </g>
  )
}
/** Bras levés (salut, joie) et bras replié sur le cœur (encouragement) : épaule → coude → patte. */
const ARM = {
  R: 'M100 124 C112 120 122 110 128 98',
  L: 'M60 124 C48 120 38 110 32 98',
  heart: 'M106 118 C114 128 108 138 96 136',
}
/** Mouvement du bras ENTIER (bras + patte) autour de l'épaule : la patte ne se détache jamais. Absent en mouvement réduit. */
function Swing({ cx, cy, amp, dur }: { cx: number; cy: number; amp: number; dur: string }) {
  return <animateTransform attributeName="transform" type="rotate" values={`0 ${cx} ${cy}; ${amp} ${cx} ${cy}; 0 ${cx} ${cy}`} dur={dur} repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1; .45 0 .55 1" />
}
const SHOULDER = { R: [100, 124], L: [60, 124] } as const
function Paw({ x, y, cls, children }: { x: number; y: number; cls: string; children?: ReactNode }) {
  return (
    <g className={cls}>
      {children}
      <ellipse cx={x} cy={y} rx="10.5" ry="10" fill={FUR_ARM} stroke={C.line} strokeWidth="1.6" />
      <ellipse cx={x} cy={y + 2} rx="5" ry="4" fill={C.pink} opacity=".8" />
      <circle cx={x - 5} cy={y - 5} r="2" fill={C.pink} opacity=".8" /><circle cx={x} cy={y - 7} r="2" fill={C.pink} opacity=".8" /><circle cx={x + 5} cy={y - 5} r="2" fill={C.pink} opacity=".8" />
    </g>
  )
}

export function Lion({ state, size = 120, decorative = false, stage = 0 }: { state: LionState; size?: number; decorative?: boolean; stage?: Stage }) {
  const { t } = useTranslation()
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const fur = 'url(#fur' + id + ')', body = 'url(#body' + id + ')', iris = 'url(#iris' + id + ')'
  const sleep = state === 'rest_evening', happy = state === 'success_habit', soft = state === 'soft_encouragement', focus = state === 'focus_academy'
  const k = SCALE[stage]
  const raised = state === 'idle_welcome' || happy
  const still = (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced')
  const swingR = still ? null : happy ? <Swing cx={SHOULDER.R[0]} cy={SHOULDER.R[1]} amp={-8} dur=".7s" /> : state === 'idle_welcome' ? <Swing cx={SHOULDER.R[0]} cy={SHOULDER.R[1]} amp={-14} dur="1.2s" /> : null
  const swingL = still || !happy ? null : <Swing cx={SHOULDER.L[0]} cy={SHOULDER.L[1]} amp={8} dur=".7s" />
  return (
    <svg className={'lion lion--' + state + ' stage-' + stage} width={size} height={Math.round(size * 1.125)} viewBox="0 0 160 180"
      role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : t(`lion.${state}`, { name: lionName })}>
      <defs>
        <radialGradient id={'fur' + id} cx="50%" cy="38%" r="65%"><stop offset="0" stopColor="#F7CB86" /><stop offset=".7" stopColor="#EBAE62" /><stop offset="1" stopColor="#D48F45" /></radialGradient>
        <linearGradient id={'body' + id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F0B868" /><stop offset="1" stopColor="#D48F45" /></linearGradient>
        <radialGradient id={'iris' + id} cx="50%" cy="65%" r="60%"><stop offset="0" stopColor="#9BE08F" /><stop offset=".55" stopColor={C.iris} /><stop offset="1" stopColor={C.irisDark} /></radialGradient>
      </defs>
      <g transform={`translate(${80 - 80 * k} ${180 - 180 * k}) scale(${k})`}>
        <g className="lion-all">
          {/* queue qui s'enroule, pompon brun foncé */}
          <g className="lion-tail">
            <path d="M112 168 C134 176 152 170 148 150" fill="none" stroke={C.line} strokeWidth="9" strokeLinecap="round" />
            <path d="M112 168 C134 176 152 170 148 150" fill="none" stroke="#D48F45" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M148 152 c-9 -1 -11 -14 -2 -18 c4 -5 11 -2 10 4 c6 3 3 14 -8 14 z" fill={C.tuft} stroke={C.line} strokeWidth="1.6" strokeLinejoin="round" />
          </g>
          {/* corps assis : arrière-trains, dos, poitrail (sous la tête : aucun vide) */}
          <ellipse cx="50" cy="158" rx="19" ry="17" fill={body} stroke={C.line} strokeWidth="1.8" />
          <ellipse cx="110" cy="158" rx="19" ry="17" fill={body} stroke={C.line} strokeWidth="1.8" />
          <path d="M46 172 C40 138 50 96 80 94 C110 96 120 138 114 172 Z" fill={body} stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M60 100 L64 108 L68 102 L72 112 L76 104 L80 114 L84 104 L88 112 L92 102 L96 108 L100 100 C104 122 96 144 80 152 C64 144 56 122 60 100 Z" fill={C.cream} />
          {/* pattes avant jointes (une patte se lève pour saluer ou célébrer : elle quitte alors le sol, jamais de membre en trop) */}
          {!happy && (
            <g>
              <path d="M68 118 C64 136 64 154 66 168" fill="none" stroke={C.line} strokeWidth="15" strokeLinecap="round" />
              <path d="M68 118 C64 136 64 154 66 168" fill="none" stroke="#EDB066" strokeWidth="12" strokeLinecap="round" />
              <ellipse cx="65" cy="170" rx="11" ry="7" fill={C.cream} stroke={C.line} strokeWidth="1.6" />
              <path d="M60 172 l0 -4 M65 173 l0 -4 M70 172 l0 -4" stroke={C.line} strokeWidth="1.3" strokeLinecap="round" />
            </g>
          )}
          {!raised && !soft && (
            <g>
              <path d="M92 118 C96 136 96 154 94 168" fill="none" stroke={C.line} strokeWidth="15" strokeLinecap="round" />
              <path d="M92 118 C96 136 96 154 94 168" fill="none" stroke="#EDB066" strokeWidth="12" strokeLinecap="round" />
              <ellipse cx="95" cy="170" rx="11" ry="7" fill={C.cream} stroke={C.line} strokeWidth="1.6" />
              <path d="M90 172 l0 -4 M95 173 l0 -4 M100 172 l0 -4" stroke={C.line} strokeWidth="1.3" strokeLinecap="round" />
            </g>
          )}
          {/* pendentif cœur (dès Marthe et Marie) */}
          {stage >= 1 && (
            <g>
              <path d="M60 110 Q80 122 100 110" fill="none" stroke={C.ruby} strokeWidth="3.5" strokeLinecap="round" />
              <path className="lion-heart" d="M80 128 c-4 -6 -13 -3 -11 4 c1 5 11 11 11 11 s10 -6 11 -11 c2 -7 -7 -10 -11 -4 z" fill={C.heart} stroke={C.line} strokeWidth="1.4" />
            </g>
          )}
          {/* bras attachés aux épaules (derrière la joue) */}
          {raised && <g className="lion-arm R"><Arm d={ARM.R} />{swingR}</g>}
          {happy && <g className="lion-arm L"><Arm d={ARM.L} />{swingL}</g>}
          {soft && <g className="lion-arm H"><Arm d={ARM.heart} /></g>}
          {/* tête */}
          <g className="lion-head">
            {/* oreilles */}
            <ellipse cx="42" cy="36" rx="17" ry="18" fill={fur} stroke={C.line} strokeWidth="1.8" /><ellipse cx="43" cy="38" rx="10" ry="11" fill={C.inner} />
            <ellipse cx="118" cy="36" rx="17" ry="18" fill={fur} stroke={C.line} strokeWidth="1.8" /><ellipse cx="117" cy="38" rx="10" ry="11" fill={C.inner} />
            <path d="M38 34 q4 -6 8 0 M114 34 q4 -6 8 0" fill="none" stroke={C.cream} strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
            {/* tête ronde, joues duveteuses */}
            <path d="M36 66 C34 38 56 24 80 24 C104 24 126 38 124 66 C126 78 122 88 116 94 L122 98 L110 100 L114 106 L100 106 C94 110 87 112 80 112 C73 112 66 110 60 106 L46 106 L50 100 L38 98 L44 94 C38 88 34 78 36 66 Z" fill={fur} stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
            {/* mèche et marques de lionceau */}
            {stage <= 1 && <path d="M74 26 Q77 14 81 24 Q85 15 88 27" fill="none" stroke={C.line} strokeWidth="1.8" strokeLinecap="round" />}
            <g fill="#C98A47" opacity=".7"><ellipse cx="74" cy="40" rx="2" ry="3" /><ellipse cx="80" cy="37" rx="2" ry="3.2" /><ellipse cx="86" cy="40" rx="2" ry="3" /></g>
            {/* sourcils */}
            <g fill="none" stroke={C.line} strokeWidth="1.9" strokeLinecap="round">
              <path d={soft ? 'M50 48 Q58 44 66 48' : focus ? 'M50 50 L66 48' : 'M50 47 Q58 43 66 46'} />
              <path d={soft ? 'M110 48 Q102 44 94 48' : focus ? 'M110 50 L94 48' : 'M110 47 Q102 43 94 46'} />
            </g>
            {/* yeux verts brillants */}
            {sleep ? (
              <g fill="none" stroke={C.line} strokeWidth="2.6" strokeLinecap="round"><path d="M48 66 Q58 74 68 66" /><path d="M92 66 Q102 74 112 66" /></g>
            ) : happy ? (
              <g fill="none" stroke={C.line} strokeWidth="3" strokeLinecap="round"><path d="M48 68 Q58 56 68 68" /><path d="M92 68 Q102 56 112 68" /></g>
            ) : (
              <g className="lion-eyes">
                {[58, 102].map(cx => (
                  <g key={cx}>
                    <ellipse cx={cx} cy="64" rx="12.5" ry={focus ? 10 : 14} fill={C.pupil} />
                    <ellipse cx={cx} cy="65" rx="10.5" ry={focus ? 8.5 : 12} fill={iris} />
                    <ellipse cx={cx} cy="66" rx="5.8" ry={focus ? 5 : 7.5} fill={C.pupil} />
                    <circle cx={cx + 4} cy="58" r="4.2" fill="#fff" />
                    <circle cx={cx - 4} cy="71" r="2" fill="#fff" />
                  </g>
                ))}
                <path d="M45 58 l-5 -3 M115 58 l5 -3" stroke={C.line} strokeWidth="1.8" strokeLinecap="round" />
              </g>
            )}
            {/* joues, museau, nez rose, moustaches */}
            <ellipse cx="44" cy="82" rx="7" ry="4" fill={C.blush} opacity=".65" />
            <ellipse cx="116" cy="82" rx="7" ry="4" fill={C.blush} opacity=".65" />
            {/* hachures de rougissement, comme dans les mangas */}
            <path d="M40 79 l-2.5 5 M44.5 79 l-2.5 5 M49 79 l-2.5 5 M113 79 l-2.5 5 M117.5 79 l-2.5 5 M122 79 l-2.5 5" stroke="#D9605F" strokeWidth="1.3" strokeLinecap="round" opacity=".75" />
            <path d="M62 86 C62 76 72 74 80 76 C88 74 98 76 98 86 C98 98 88 104 80 104 C72 104 62 98 62 86 Z" fill={C.cream} />
            <path d="M73 80 Q80 76 87 80 Q85 87 80 88 Q75 87 73 80 Z" fill={C.pink} stroke={C.line} strokeWidth="1.3" />
            {happy
              ? <path d="M70 92 Q80 104 90 92 Z" fill="#B93A4B" stroke={C.line} strokeWidth="1.6" strokeLinejoin="round" />
              : <path d={soft ? 'M73 95 Q80 98 87 95' : 'M80 88 L80 92 M72 92 Q76 96 80 92 Q84 96 88 92'} fill="none" stroke={C.line} strokeWidth="1.8" strokeLinecap="round" />}
            <g stroke="#FFF7EA" strokeWidth="1" strokeLinecap="round" opacity=".9">
              <path d="M62 88 L44 85 M62 92 L44 94 M98 88 L116 85 M98 92 L116 94" />
            </g>
            {focus && <g fill="none" stroke={C.line} strokeWidth="2"><circle cx="58" cy="64" r="15" /><circle cx="102" cy="64" r="15" /><path d="M73 63 L87 63" /></g>}
            {/* attributs d'étape */}
            {stage === 2 && <path d="M110 22 q8 -2 10 6 q-8 2 -10 -6 z M114 30 q8 0 8 8 q-8 0 -8 -8 z" fill={C.leaf} stroke="#2A6E3C" strokeWidth="1" />}
            {stage === 3 && (
              <g>
                <path d="M60 34 Q80 22 100 34" fill="none" stroke={C.gold} strokeWidth="3.5" strokeLinecap="round" />
                <path d="M74 30 L80 18 L86 30 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="1.4" strokeLinejoin="round" />
                <circle cx="80" cy="25" r="2.4" fill={C.sapphire} />
              </g>
            )}
            {stage === 4 && <Crown />}
          </g>
          {raised && <Paw x={128} y={94} cls="lion-paw R">{swingR}</Paw>}
          {happy && <Paw x={32} y={94} cls="lion-paw L">{swingL}</Paw>}
          {soft && <g className="lion-pawheart"><ellipse cx="95" cy="135" rx="10" ry="8" fill={FUR_ARM} stroke={C.line} strokeWidth="1.6" /><path d="M90 133 l0 4 M95 132 l0 4 M100 133 l0 4" stroke={C.line} strokeWidth="1.2" strokeLinecap="round" /></g>}
          {focus && (
            <g className="lion-book">
              <path d="M56 140 L80 146 L104 140 L104 162 L80 168 L56 162 Z" fill="#fff" stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M80 146 L80 168" stroke={C.line} strokeWidth="1.6" />
              <path d="M62 148 L76 151 M62 154 L76 157 M84 151 L98 148 M84 157 L98 154" stroke="#9AA0B5" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          )}
          {sleep && <g className="lion-z" fill="none" stroke="var(--pri)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M124 22 h10 l-10 10 h10" /><path d="M138 6 h7 l-7 7 h7" /></g>}
        </g>
      </g>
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

/** La lionne qui parle : bulle de dialogue. Si `onOpen` est fourni, toucher la lionne ouvre son chemin de croissance. */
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
