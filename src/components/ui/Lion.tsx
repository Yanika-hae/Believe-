// Mascotte : la lionne Believe, la reine. Personnage original de style kawaii (grosse tête, grands yeux brillants, corps assis), animé en CSS.
// Elle grandit avec la progression (`stage` : lionceau → jeune lionne → lionne → reine couronnée) et a 5 humeurs (cahier des charges 1.3).
// Le moteur de rendu est isolé : un fichier Rive/Lottie d'illustrateur pourra la remplacer sans changer les écrans.
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export type LionState = 'idle_welcome' | 'success_habit' | 'soft_encouragement' | 'focus_academy' | 'rest_evening'
export const LION_STATES: readonly LionState[] = ['idle_welcome', 'success_habit', 'soft_encouragement', 'focus_academy', 'rest_evening']
export type Stage = 0 | 1 | 2 | 3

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

const C = { fur: '#EDB56A', furShade: '#D9964A', light: '#FBE6C2', inner: '#A86330', line: '#7A4520', iris: '#3F9A57', irisDark: '#23623A', pupil: '#1C1410', nose: '#E58A8E', blush: '#F4A0A0', tuft: '#8A4E22', gold: '#F2C94C', goldDark: '#C9971C', ruby: '#D7263D', heart: '#E5344E' }
/** Taille relative selon le palier : le lionceau est petit, la reine occupe tout le cadre. */
const SCALE: Record<Stage, number> = { 0: 0.8, 1: 0.88, 2: 0.95, 3: 1 }

export function Lion({ state, size = 120, decorative = false, stage = 0 }: { state: LionState; size?: number; decorative?: boolean; stage?: Stage }) {
  const { t } = useTranslation()
  const sleep = state === 'rest_evening', happy = state === 'success_habit', soft = state === 'soft_encouragement', focus = state === 'focus_academy'
  const k = SCALE[stage]
  return (
    <svg className={'lion lion--' + state + ' stage-' + stage} width={size} height={Math.round(size * 1.125)} viewBox="0 0 160 180"
      role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : t(`lion.${state}`)}>
      <g transform={`translate(${80 - 80 * k} ${180 - 180 * k}) scale(${k})`}>
        <g className="lion-all">
          {/* queue à pompon */}
          <g className="lion-tail">
            <path d="M110 160 C138 162 146 140 138 120" fill="none" stroke={C.furShade} strokeWidth="6" strokeLinecap="round" />
            <path d="M138 120 c-9 -2 -9 -16 0 -18 c9 2 9 16 0 18 z" fill={C.tuft} stroke={C.line} strokeWidth="1.8" />
          </g>
          {/* corps assis */}
          <path d="M50 172 C42 140 54 112 80 112 C106 112 118 140 110 172 Z" fill={C.fur} stroke={C.line} strokeWidth="2.2" strokeLinejoin="round" />
          <ellipse cx="48" cy="160" rx="13" ry="14" fill={C.furShade} stroke={C.line} strokeWidth="2" />
          <ellipse cx="112" cy="160" rx="13" ry="14" fill={C.furShade} stroke={C.line} strokeWidth="2" />
          <path d="M66 122 Q80 116 94 122 Q98 146 80 156 Q62 146 66 122 Z" fill={C.light} />
          {/* pattes avant */}
          <g className={'lion-armL' + (happy ? ' up' : '')}>
            <path d="M66 128 L64 166" stroke={C.line} strokeWidth="14" strokeLinecap="round" /><path d="M66 128 L64 166" stroke={C.fur} strokeWidth="10.5" strokeLinecap="round" />
            <path d="M60 168 l0 -3 M64 169 l0 -3 M68 168 l0 -3" stroke={C.line} strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <g className={'lion-armR' + (state === 'idle_welcome' ? ' wave' : happy ? ' up' : soft ? ' heart' : '')}>
            <path d="M94 128 L96 166" stroke={C.line} strokeWidth="14" strokeLinecap="round" /><path d="M94 128 L96 166" stroke={C.fur} strokeWidth="10.5" strokeLinecap="round" />
            <path d="M92 168 l0 -3 M96 169 l0 -3 M100 168 l0 -3" stroke={C.line} strokeWidth="1.4" strokeLinecap="round" />
          </g>
          {/* pendentif cœur (dès la jeune lionne) */}
          {stage >= 1 && (
            <g>
              <path d="M58 112 Q80 124 102 112" fill="none" stroke={C.ruby} strokeWidth="4" strokeLinecap="round" />
              <path className="lion-heart" d="M80 132 c-4 -6 -13 -3 -11 4 c1 5 11 11 11 11 s10 -6 11 -11 c2 -7 -7 -10 -11 -4 z" fill={C.heart} stroke={C.line} strokeWidth="1.6" />
            </g>
          )}
          {/* tête */}
          <g className="lion-head">
            <circle cx="46" cy="36" r="13" fill={C.fur} stroke={C.line} strokeWidth="2.2" /><circle cx="46" cy="37" r="7" fill={C.inner} />
            <circle cx="114" cy="36" r="13" fill={C.fur} stroke={C.line} strokeWidth="2.2" /><circle cx="114" cy="37" r="7" fill={C.inner} />
            <path d="M40 70 C38 40 58 28 80 28 C102 28 122 40 120 70 C122 84 116 92 108 96 L112 100 L102 99 C96 104 88 106 80 106 C72 106 64 104 58 99 L48 100 L52 96 C44 92 38 84 40 70 Z" fill={C.fur} stroke={C.line} strokeWidth="2.2" strokeLinejoin="round" />
            {/* mèche du lionceau */}
            {stage <= 1 && <path d="M74 30 Q78 18 82 28 Q86 20 88 31" fill="none" stroke={C.line} strokeWidth="2" strokeLinecap="round" />}
            {/* sourcils */}
            <g fill="none" stroke={C.line} strokeWidth="2" strokeLinecap="round">
              <path d={soft ? 'M54 50 Q61 46 67 50' : focus ? 'M54 52 L67 50' : 'M54 49 Q61 45 67 48'} />
              <path d={soft ? 'M106 50 Q99 46 93 50' : focus ? 'M106 52 L93 50' : 'M106 49 Q99 45 93 48'} />
            </g>
            {/* yeux kawaii */}
            {sleep ? (
              <g fill="none" stroke={C.line} strokeWidth="2.6" strokeLinecap="round"><path d="M53 66 Q61 72 69 66" /><path d="M91 66 Q99 72 107 66" /></g>
            ) : happy ? (
              <g fill="none" stroke={C.line} strokeWidth="3" strokeLinecap="round"><path d="M53 68 Q61 57 69 68" /><path d="M91 68 Q99 57 107 68" /></g>
            ) : (
              <g className="lion-eyes">
                <ellipse cx="61" cy="65" rx="10" ry={focus ? 8 : 12} fill={C.irisDark} />
                <ellipse cx="61" cy="66" rx="8" ry={focus ? 6.5 : 10} fill={C.iris} />
                <ellipse cx="61" cy="67" rx="5" ry={focus ? 4.5 : 7} fill={C.pupil} />
                <circle cx="64.5" cy="60" r="3.6" fill="#fff" /><circle cx="57.5" cy="71" r="1.8" fill="#fff" />
                <ellipse cx="99" cy="65" rx="10" ry={focus ? 8 : 12} fill={C.irisDark} />
                <ellipse cx="99" cy="66" rx="8" ry={focus ? 6.5 : 10} fill={C.iris} />
                <ellipse cx="99" cy="67" rx="5" ry={focus ? 4.5 : 7} fill={C.pupil} />
                <circle cx="102.5" cy="60" r="3.6" fill="#fff" /><circle cx="95.5" cy="71" r="1.8" fill="#fff" />
                {/* cils */}
                <path d="M51 58 l-4 -3 M109 58 l4 -3" stroke={C.line} strokeWidth="2" strokeLinecap="round" />
              </g>
            )}
            {/* joues et museau */}
            <ellipse cx="50" cy="82" rx="7" ry="4" fill={C.blush} opacity=".7" />
            <ellipse cx="110" cy="82" rx="7" ry="4" fill={C.blush} opacity=".7" />
            <ellipse cx="80" cy="86" rx="17" ry="12" fill={C.light} />
            <path d="M74 80 Q80 76 86 80 Q84 85 80 86 Q76 85 74 80 Z" fill={C.nose} stroke={C.line} strokeWidth="1.4" />
            {happy
              ? <path d="M71 90 Q80 102 89 90 Z" fill="#B93A4B" stroke={C.line} strokeWidth="1.8" strokeLinejoin="round" />
              : <path d={soft ? 'M73 93 Q80 96 87 93' : 'M80 86 L80 90 M72 90 Q76 94 80 90 Q84 94 88 90'} fill="none" stroke={C.line} strokeWidth="1.9" strokeLinecap="round" />}
            <g fill={C.line}><circle cx="68" cy="88" r=".9" /><circle cx="66" cy="92" r=".9" /><circle cx="92" cy="88" r=".9" /><circle cx="94" cy="92" r=".9" /></g>
            {focus && <g fill="none" stroke={C.line} strokeWidth="2"><circle cx="61" cy="65" r="13" /><circle cx="99" cy="65" r="13" /><path d="M74 64 L86 64" /></g>}
            {/* diadème (lionne) ou couronne (reine) */}
            {stage === 2 && <path d="M66 32 L71 22 L76 30 L80 18 L84 30 L89 22 L94 32 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="1.6" strokeLinejoin="round" />}
            {stage === 3 && (
              <g className="lion-crown">
                <path d="M56 34 L60 12 L70 24 L80 6 L90 24 L100 12 L104 34 Z" fill={C.gold} stroke={C.goldDark} strokeWidth="2" strokeLinejoin="round" />
                <rect x="56" y="30" width="48" height="7" rx="3" fill={C.gold} stroke={C.goldDark} strokeWidth="1.6" />
                <circle cx="80" cy="7" r="3.2" fill={C.ruby} /><circle cx="60" cy="12" r="2.6" fill={C.ruby} /><circle cx="100" cy="12" r="2.6" fill={C.ruby} />
                <circle cx="80" cy="33.5" r="2.4" fill={C.ruby} />
              </g>
            )}
          </g>
          {focus && (
            <g className="lion-book">
              <path d="M58 140 L80 146 L102 140 L102 162 L80 168 L58 162 Z" fill="#fff" stroke={C.line} strokeWidth="2" strokeLinejoin="round" />
              <path d="M80 146 L80 168" stroke={C.line} strokeWidth="1.8" />
              <path d="M64 148 L76 151 M64 154 L76 157 M84 151 L96 148 M84 157 L96 154" stroke="#9AA0B5" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          )}
          {sleep && <g className="lion-z" fill="none" stroke="var(--pri)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M122 22 h10 l-10 10 h10" /><path d="M136 6 h7 l-7 7 h7" /></g>}
        </g>
      </g>
      {happy && (
        <g className="lion-confetti">
          <rect x="16" y="30" width="8" height="8" rx="2" fill="#F5C451" />
          <circle cx="142" cy="44" r="5" fill="#34D399" />
          <rect x="134" y="88" width="7" height="7" rx="2" fill="#F472B6" transform="rotate(20 137 91)" />
          <circle cx="20" cy="92" r="4.5" fill="#60A5FA" />
          <rect x="30" y="6" width="6" height="10" rx="2" fill="#A78BFA" transform="rotate(-25 33 11)" />
        </g>
      )}
    </svg>
  )
}

/** La lionne qui parle : bulle de dialogue, comme une compagne d'apprentissage. */
export function LionSays({ state, children, size = 96, stage = 0 }: { state: LionState; children: ReactNode; size?: number; stage?: Stage }) {
  return (
    <div className="lion-says">
      <Lion state={state} size={size} stage={stage} />
      <p className="bubble">{children}</p>
    </div>
  )
}
