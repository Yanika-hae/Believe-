// Mascotte « Lion Believe » : dessin vectoriel original au trait (style manga épuré), animé en CSS (transform/opacity : 60 i/s, aucun poids d'image).
// Les 5 états du cahier des charges (1.3) sont des classes ; le moteur de rendu est isolé pour accueillir plus tard un fichier Rive/Lottie
// livré par l'illustrateur, sans changer les écrans (même composant, mêmes états).
import { useTranslation } from 'react-i18next'

export type LionState = 'idle_welcome' | 'success_habit' | 'soft_encouragement' | 'focus_academy' | 'rest_evening'
export const LION_STATES: readonly LionState[] = ['idle_welcome', 'success_habit', 'soft_encouragement', 'focus_academy', 'rest_evening']

/**
 * État réactif selon l'heure et l'avancement des habitudes du jour (accueil) :
 * soir (≥ 21 h) → repos ; toutes les habitudes faites → célébration ; hier manqué sans rien aujourd'hui → encouragement ; sinon → accueil.
 */
export function lionStateFor(o: { hour: number; done: number; total: number; missedYesterday: boolean; calm?: boolean }): LionState {
  if (o.hour >= 21 || o.hour < 5) return 'rest_evening'
  if (o.calm) return 'rest_evening'
  if (o.total > 0 && o.done >= o.total) return 'success_habit'
  if (o.missedYesterday && o.done === 0) return 'soft_encouragement'
  return 'idle_welcome'
}

export function Lion({ state, size = 120, decorative = false }: { state: LionState; size?: number; decorative?: boolean }) {
  const { t } = useTranslation()
  const closed = state === 'rest_evening', focus = state === 'focus_academy', soft = state === 'soft_encouragement'
  return (
    <svg className={'lion lion--' + state} width={size} height={size} viewBox="0 0 120 120"
      role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : t(`lion.${state}`)}>
      <g className="lion-body">
        {/* crinière : 12 mèches au trait, or doux */}
        <g className="lion-mane" fill="none" stroke="var(--deco)" strokeWidth="1.5" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180, x1 = 60 + Math.cos(a) * 30, y1 = 62 + Math.sin(a) * 30, x2 = 60 + Math.cos(a + 0.26) * 44, y2 = 62 + Math.sin(a + 0.26) * 44
            const cx = 60 + Math.cos(a + 0.05) * 46, cy = 62 + Math.sin(a + 0.05) * 46
            return <path key={i} d={`M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`} />
          })}
        </g>
        {/* visage */}
        <g fill="var(--card)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M38 44 Q34 32 44 34 Q46 40 44 44Z" />
          <path d="M82 44 Q86 32 76 34 Q74 40 76 44Z" />
          <path d="M60 32 C80 32 90 46 89 64 C88 82 76 92 60 92 C44 92 32 82 31 64 C30 46 40 32 60 32Z" />
        </g>
        {/* sourcils */}
        <g fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round">
          <path d={soft ? 'M42 50 Q48 46 53 49' : focus ? 'M42 51 L53 49' : 'M42 49 Q48 46 53 48'} />
          <path d={soft ? 'M78 50 Q72 46 67 49' : focus ? 'M78 51 L67 49' : 'M78 49 Q72 46 67 48'} />
        </g>
        {/* yeux */}
        {closed ? (
          <g fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round">
            <path d="M42 60 Q48 64 54 60" /><path d="M66 60 Q72 64 78 60" />
          </g>
        ) : (
          <g className="lion-eyes">
            <ellipse cx="48" cy="60" rx="6" ry={focus ? 4.5 : 7} fill="var(--ink)" />
            <ellipse cx="72" cy="60" rx="6" ry={focus ? 4.5 : 7} fill="var(--ink)" />
            <circle cx="50" cy="57" r="1.8" fill="var(--card)" /><circle cx="74" cy="57" r="1.8" fill="var(--card)" />
          </g>
        )}
        {/* museau */}
        <g fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M56 70 L64 70 L60 74Z" fill="var(--deco)" />
          <path d={state === 'success_habit' ? 'M52 77 Q60 85 68 77' : soft ? 'M54 79 Q60 82 66 79' : 'M54 78 Q57 81 60 78 Q63 81 66 78'} />
        </g>
        {/* joues */}
        <g fill="var(--deco)" opacity=".35"><ellipse cx="40" cy="71" rx="5" ry="3" /><ellipse cx="80" cy="71" rx="5" ry="3" /></g>
      </g>
      {/* accessoires d'état */}
      {state === 'success_habit' && (
        <g className="lion-spark" fill="none" stroke="var(--deco)" strokeWidth="1.5" strokeLinecap="round">
          <path d="M14 24 l0 8 M10 28 l8 0" /><path d="M104 18 l0 8 M100 22 l8 0" /><path d="M106 88 l0 6 M103 91 l6 0" />
        </g>
      )}
      {focus && <path className="lion-book" d="M44 98 L60 102 L76 98 L76 110 L60 114 L44 110Z M60 102 L60 114" fill="var(--card)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />}
      {closed && <g className="lion-z" fill="none" stroke="var(--mut)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M92 26 h8 l-8 8 h8" /><path d="M102 12 h6 l-6 6 h6" /></g>}
    </svg>
  )
}
