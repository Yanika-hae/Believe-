// Carte d'évolution 9:16 (1080 × 1920, format story) : la lionne, son prénom, son étape, ses points, la série et les badges.
// Dessinée sur l'appareil (Canvas) à partir de données NON sensibles uniquement : aucune habitude nommée, aucune donnée de santé,
// aucune prière ni note. Tout ce qui est dessiné figure aussi dans l'aperçu à l'écran (rowsOfEvolution).
import { BADGES, earnedBadges } from '../../badges'
import { bilanOf } from '../../bilan'
import { streak, today } from '../../lib'
import type { State } from '../../lib'
import i18n from 'i18next'
import { DOMAINS, domainXp, lionNameOf, nextStep, stagesFor, xpFrom } from '../lioness/growth'
import { gender } from '../gender/gender'
import type { Stage } from '../lioness/growth'

export const CW = 1080, CH = 1920
const en = (): boolean => !!i18n.language?.startsWith('en')

export interface Evolution {
  name: string; stage: Stage; stageName: string; virtue: string; xp: number; pct: number; nextName: string | null
  streak: number; rate: number; badges: number; badgesTotal: number
  domains: { label: string; pct: number }[]
}

export function evolutionOf(s: Readonly<State>, day = today()): Evolution {
  const STAGES = stagesFor(gender(s))
  const xp = xpFrom(s), n = nextStep(xp), st = STAGES[n.stage], dx = domainXp(s)
  const max = Math.max(1, ...Object.values(dx))
  return {
    name: lionNameOf(s), stage: n.stage, stageName: en() ? st.en : st.name, virtue: en() ? st.virtueEn : st.virtue, xp, pct: n.pct, nextName: n.next === null ? null : en() ? STAGES[n.next].en : STAGES[n.next].name,
    streak: Math.max(0, ...s.habits.map(h => streak(s as State, h.id))),
    rate: bilanOf(s as State, day).rate,
    badges: earnedBadges(s as State).length, badgesTotal: BADGES.length,
    domains: DOMAINS.map(d => ({ label: en() ? d.en : d.label, pct: Math.round(100 * dx[d.key] / max) })),
  }
}

/** Les lignes de texte de la carte, dans l'ordre : l'aperçu à l'écran affiche exactement celles-ci. */
export function rowsOfEvolution(e: Evolution): string[] {
  return [
    e.name,
    en() ? 'Stage ' + (e.stage + 1) + ' of 5 · ' + e.stageName : 'Étape ' + (e.stage + 1) + ' sur 5 · ' + e.stageName,
    e.virtue,
    e.xp + (en() ? ' growth points' : ' points de croissance'),
    en() ? 'Streak: ' + e.streak + ' day' + (e.streak > 1 ? 's' : '') : 'Série : ' + e.streak + ' jour' + (e.streak > 1 ? 's' : ''),
    en() ? 'Habits this week: ' + e.rate + '%' : 'Habitudes cette semaine : ' + e.rate + ' %',
    en() ? 'Badges: ' + e.badges + ' of ' + e.badgesTotal : 'Badges : ' + e.badges + ' sur ' + e.badgesTotal,
  ]
}

const SERIF = 'Georgia, "Playfair Display", "Times New Roman", serif', SANS = 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif'
const K = { bg1: '#1B1036', bg2: '#0B0D1A', gold: '#F5C451', ink: '#F5F3FF', mut: '#C9CBE0', tile: 'rgba(255,255,255,.08)', bar: 'rgba(255,255,255,.14)', r: ['#A78BFA', '#F472B6', '#34D399', '#F5C451', '#FB7185'] }

function center(ctx: CanvasRenderingContext2D, t: string, y: number, font: string, c: string, max = CW - 160) {
  ctx.font = font; ctx.fillStyle = c
  let s = t
  while (s.length > 1 && ctx.measureText(s).width > max) s = s.slice(0, -2) + '…'
  ctx.fillText(s, CW / 2, y)
}
function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill()
}

/** Peint la carte. `lion` : image de la mascotte (facultative : sans elle, la carte reste complète). */
export function paintEvolution(ctx: CanvasRenderingContext2D, e: Evolution, lion: CanvasImageSource | null): void {
  const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, K.bg1); g.addColorStop(1, K.bg2)
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH)
  const halo = ctx.createRadialGradient(CW / 2, 560, 40, CW / 2, 560, 520); halo.addColorStop(0, 'rgba(245,196,81,.30)'); halo.addColorStop(1, 'rgba(245,196,81,0)')
  ctx.fillStyle = halo; ctx.fillRect(0, 0, CW, 1100)
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
  center(ctx, 'B E L I E V E', 150, '600 40px ' + SANS, K.gold)
  if (lion) ctx.drawImage(lion, CW / 2 - 280, 220, 560, 630)
  const rows = rowsOfEvolution(e)
  center(ctx, rows[0], 960, '700 92px ' + SERIF, K.ink)
  center(ctx, rows[1], 1036, '600 42px ' + SANS, K.gold)
  center(ctx, rows[2], 1096, 'italic 400 40px ' + SERIF, K.mut)
  // jauge vers l'étape suivante
  ctx.fillStyle = K.bar; round(ctx, 140, 1140, CW - 280, 22, 11)
  ctx.fillStyle = K.gold; round(ctx, 140, 1140, Math.max(22, (CW - 280) * e.pct / 100), 22, 11)
  center(ctx, rows[3] + (e.nextName ? (en() ? ' · next stage: ' : ' · prochaine étape : ') + e.nextName : en() ? ' · final stage' : ' · étape finale'), 1214, '400 32px ' + SANS, K.mut)
  // trois tuiles
  const tiles: [string, string][] = [[String(e.streak), en() ? 'day streak' : 'jours de série'], [e.rate + (en() ? '%' : ' %'), en() ? 'habits' : 'habitudes'], [e.badges + '/' + e.badgesTotal, 'badges']]
  tiles.forEach(([v, l], i) => {
    const x = 90 + i * 310
    ctx.fillStyle = K.tile; round(ctx, x, 1270, 280, 200, 28)
    ctx.font = '700 72px ' + SANS; ctx.fillStyle = K.r[i]; ctx.fillText(v, x + 140, 1380)
    ctx.font = '400 30px ' + SANS; ctx.fillStyle = K.mut; ctx.fillText(l, x + 140, 1432)
  })
  // cinq domaines de vie
  ctx.textAlign = 'left'
  e.domains.forEach((d, i) => {
    const y = 1530 + i * 58
    ctx.font = '400 28px ' + SANS; ctx.fillStyle = K.mut; ctx.fillText(d.label, 140, y + 20)
    ctx.fillStyle = K.bar; round(ctx, 560, y, 380, 18, 9)
    ctx.fillStyle = K.r[i]; round(ctx, 560, y, Math.max(18, 380 * d.pct / 100), 18, 9)
  })
  ctx.textAlign = 'center'
  center(ctx, en() ? 'Grow with me on Believe' : 'Grandis avec moi sur Believe', 1860, '600 34px ' + SANS, K.gold)
}

/** Image de la mascotte à partir de son SVG affiché à l'écran (même dessin, sans requête réseau). */
export function svgImage(svg: SVGSVGElement): Promise<HTMLImageElement | null> {
  return new Promise(res => {
    try {
      const clone = svg.cloneNode(true) as SVGSVGElement
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', '560'); clone.setAttribute('height', '630')
      const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone))
      const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = url
      setTimeout(() => res(null), 3000)
    } catch { res(null) }
  })
}

export async function evolutionBlob(e: Evolution, svg: SVGSVGElement | null): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('canvas')
  paintEvolution(ctx, e, svg ? await svgImage(svg) : null)
  return new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('png'))), 'image/png'))
}
