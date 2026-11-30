// Mascotte « Lion Believe » : personnage manga original (chibi, corps entier), animé en CSS (transform/opacity : 60 i/s, aucun poids d'image).
// Présence façon compagnon d'apprentissage : il salue, célèbre, encourage, se concentre et se repose (5 états du cahier des charges, 1.3).
// Le moteur de rendu est isolé : un fichier Rive/Lottie livré par l'illustrateur pourra le remplacer sans changer les écrans.
import { useTranslation } from 'react-i18next'

export type LionState = 'idle_welcome' | 'success_habit' | 'soft_encouragement' | 'focus_academy' | 'rest_evening'
export const LION_STATES: readonly LionState[] = ['idle_welcome', 'success_habit', 'soft_encouragement', 'focus_academy', 'rest_evening']

/**
 * État réactif selon l'heure et l'avancement des habitudes du jour (accueil) :
 * soir (≥ 21 h) ou Journée calme → repos ; toutes les habitudes faites → célébration ; hier manqué sans rien aujourd'hui → encouragement ; sinon → accueil.
 */
export function lionStateFor(o: { hour: number; done: number; total: number; missedYesterday: boolean; calm?: boolean }): LionState {
  if (o.hour >= 21 || o.hour < 5) return 'rest_evening'
  if (o.calm) return 'rest_evening'
  if (o.total > 0 && o.done >= o.total) return 'success_habit'
  if (o.missedYesterday && o.done === 0) return 'soft_encouragement'
  return 'idle_welcome'
}

const C = { fur: '#F4B940', furDark: '#D9921F', belly: '#FDE7B4', mane: '#E3761F', maneDark: '#B8530F', line: '#5A2E0C', scarf: '#1F9E6B', scarfDark: '#167A52', blush: '#F59AA0', eye: '#3B1F0E', nose: '#6B3410' }

/** Crinière manga : 14 pics autour de la tête. */
const MANE = (() => {
  const cx = 80, cy = 62, r1 = 40, r2 = 56, n = 14, pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 === 0 ? r2 : r1
    pts.push((cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r * 0.95).toFixed(1))
  }
  return pts.join(' ')
})()

export function Lion({ state, size = 120, decorative = false }: { state: LionState; size?: number; decorative?: boolean }) {
  const { t } = useTranslation()
  const sleep = state === 'rest_evening', happy = state === 'success_habit', soft = state === 'soft_encouragement', focus = state === 'focus_academy'
  return (
    <svg className={'lion lion--' + state} width={size} height={Math.round(size * 1.125)} viewBox="0 0 160 180"
      role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : t(`lion.${state}`)}>
      <g className="lion-all">
        {/* queue */}
        <g className="lion-tail">
          <path d="M112 150 C140 150 146 128 136 112" fill="none" stroke={C.furDark} strokeWidth="7" strokeLinecap="round" />
          <path d="M136 112 c-8 -4 -6 -16 2 -16 c8 0 10 12 2 18 z" fill={C.mane} stroke={C.line} strokeWidth="2" />
        </g>
        {/* corps */}
        <path d="M50 168 C44 130 56 108 80 108 C104 108 116 130 110 168 Z" fill={C.fur} stroke={C.line} strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="80" cy="145" rx="19" ry="20" fill={C.belly} />
        {/* pieds */}
        <ellipse cx="64" cy="169" rx="13" ry="7" fill={C.fur} stroke={C.line} strokeWidth="2.5" />
        <ellipse cx="96" cy="169" rx="13" ry="7" fill={C.fur} stroke={C.line} strokeWidth="2.5" />
        {/* bras gauche */}
        <g className={'lion-armL' + (happy ? ' up' : '')}>
          <path d="M56 122 C44 130 42 142 48 148" fill="none" stroke={C.line} strokeWidth="13" strokeLinecap="round" />
          <path d="M56 122 C44 130 42 142 48 148" fill="none" stroke={C.fur} strokeWidth="9" strokeLinecap="round" />
        </g>
        {/* bras droit : salue, lève, se pose sur le cœur, tient le livre */}
        <g className={'lion-armR' + (state === 'idle_welcome' ? ' wave' : happy ? ' up' : soft ? ' heart' : '')}>
          <path d="M104 122 C116 130 118 142 112 148" fill="none" stroke={C.line} strokeWidth="13" strokeLinecap="round" />
          <path d="M104 122 C116 130 118 142 112 148" fill="none" stroke={C.fur} strokeWidth="9" strokeLinecap="round" />
        </g>
        {/* écharpe */}
        <path d="M54 108 Q80 120 106 108 L104 118 Q80 130 56 118 Z" fill={C.scarf} stroke={C.line} strokeWidth="2" strokeLinejoin="round" />
        <path className="lion-scarf" d="M92 118 L100 140 L90 138 L86 120 Z" fill={C.scarfDark} stroke={C.line} strokeWidth="2" strokeLinejoin="round" />
        {/* tête */}
        <g className="lion-head">
          <polygon points={MANE} fill={C.mane} stroke={C.line} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="50" cy="34" r="10" fill={C.fur} stroke={C.line} strokeWidth="2.5" />
          <circle cx="110" cy="34" r="10" fill={C.fur} stroke={C.line} strokeWidth="2.5" />
          <circle cx="50" cy="35" r="5" fill={C.blush} />
          <circle cx="110" cy="35" r="5" fill={C.blush} />
          <circle cx="80" cy="64" r="38" fill={C.fur} stroke={C.line} strokeWidth="2.5" />
          {/* mèche manga */}
          <path d="M70 28 Q78 20 80 30 Q84 18 92 28 Q86 30 80 36 Q74 30 70 28 Z" fill={C.mane} stroke={C.line} strokeWidth="2" strokeLinejoin="round" />
          {/* sourcils */}
          <g fill="none" stroke={C.line} strokeWidth="2.5" strokeLinecap="round">
            <path d={soft ? 'M58 50 Q64 46 70 50' : focus ? 'M58 52 L70 50' : 'M58 49 Q64 45 70 48'} />
            <path d={soft ? 'M102 50 Q96 46 90 50' : focus ? 'M102 52 L90 50' : 'M102 49 Q96 45 90 48'} />
          </g>
          {/* yeux manga */}
          {sleep ? (
            <g fill="none" stroke={C.eye} strokeWidth="3" strokeLinecap="round"><path d="M58 64 Q64 70 70 64" /><path d="M90 64 Q96 70 102 64" /></g>
          ) : happy ? (
            <g fill="none" stroke={C.eye} strokeWidth="3.5" strokeLinecap="round"><path d="M57 66 Q64 56 71 66" /><path d="M89 66 Q96 56 103 66" /></g>
          ) : (
            <g className="lion-eyes">
              <ellipse cx="64" cy="63" rx="8" ry={focus ? 7 : 10} fill={C.eye} />
              <ellipse cx="96" cy="63" rx="8" ry={focus ? 7 : 10} fill={C.eye} />
              <circle cx="67" cy="58" r="3.4" fill="#fff" /><circle cx="61" cy="67" r="1.6" fill="#fff" />
              <circle cx="99" cy="58" r="3.4" fill="#fff" /><circle cx="93" cy="67" r="1.6" fill="#fff" />
            </g>
          )}
          {/* joues */}
          <ellipse cx="52" cy="76" rx="7" ry="4.5" fill={C.blush} opacity=".75" />
          <ellipse cx="108" cy="76" rx="7" ry="4.5" fill={C.blush} opacity=".75" />
          {/* museau */}
          <ellipse cx="80" cy="80" rx="15" ry="11" fill={C.belly} />
          <path d="M74 74 Q80 70 86 74 Q83 80 80 80 Q77 80 74 74 Z" fill={C.nose} />
          {happy
            ? <path d="M70 84 Q80 98 90 84 Z" fill="#B3263B" stroke={C.line} strokeWidth="2" strokeLinejoin="round" />
            : <path d={soft ? 'M73 87 Q80 91 87 87' : 'M72 85 Q76 89 80 85 Q84 89 88 85'} fill="none" stroke={C.line} strokeWidth="2.2" strokeLinecap="round" />}
          {/* lunettes d'étude */}
          {focus && <g fill="none" stroke={C.line} strokeWidth="2.2"><circle cx="64" cy="63" r="12" /><circle cx="96" cy="63" r="12" /><path d="M76 62 L84 62" /></g>}
        </g>
        {/* accessoires d'état */}
        {focus && (
          <g className="lion-book">
            <path d="M58 132 L80 138 L102 132 L102 154 L80 160 L58 154 Z" fill="#fff" stroke={C.line} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M80 138 L80 160" stroke={C.line} strokeWidth="2" />
            <path d="M64 140 L76 143 M64 146 L76 149 M84 143 L96 140 M84 149 L96 146" stroke="#9AA0B5" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}
        {soft && <path className="lion-heart" d="M108 124 c-3 -5 -11 -3 -9 3 c1 4 9 9 9 9 s8 -5 9 -9 c2 -6 -6 -8 -9 -3 z" fill="#F0566B" stroke={C.line} strokeWidth="1.6" />}
        {sleep && <g className="lion-z" fill="none" stroke="var(--pri)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M118 20 h10 l-10 10 h10" /><path d="M132 4 h7 l-7 7 h7" /></g>}
      </g>
      {happy && (
        <g className="lion-confetti">
          <rect x="18" y="30" width="8" height="8" rx="2" fill="#F5C451" />
          <circle cx="140" cy="44" r="5" fill="#34D399" />
          <rect x="132" y="88" width="7" height="7" rx="2" fill="#F472B6" transform="rotate(20 135 91)" />
          <circle cx="22" cy="92" r="4.5" fill="#60A5FA" />
          <rect x="30" y="6" width="6" height="10" rx="2" fill="#A78BFA" transform="rotate(-25 33 11)" />
        </g>
      )}
    </svg>
  )
}

/** Le lion qui parle : bulle de dialogue, comme un compagnon d'apprentissage. */
export function LionSays({ state, children, size = 96 }: { state: LionState; children: React.ReactNode; size?: number }) {
  return (
    <div className="lion-says">
      <Lion state={state} size={size} />
      <p className="bubble">{children}</p>
    </div>
  )
}
