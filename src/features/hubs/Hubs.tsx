// Pages des piliers Académie, Lifestyle et Communauté : chaque entrée mène à une rubrique existante (aucune fonction perdue).
// Les entrées des lots suivants sont visibles mais marquées « Bientôt », sans lien mort.
import { useTranslation } from 'react-i18next'
import type { LucideIcon } from 'lucide-react'
import { BookOpen, Camera, CalendarDays, ChefHat, Dumbbell, HeartPulse, Languages, Mic, MessagesSquare, Music, NotebookPen, Puzzle, Share2, Sparkles, Shirt, Gem, Users, Palette } from 'lucide-react'
import { Icon } from '../../components/ui/kit'
import { currentGrammar } from '../gender/gender'

type Tone = 'violet' | 'amber' | 'emerald' | 'coral' | 'ocean' | 'rose' | 'indigo' | 'gold'
type Entry = { key: string; icon: LucideIcon; href: string | null; tone: Tone }
type Pillar = 'academy' | 'lifestyle' | 'community'

export const HUBS: Record<Pillar, Entry[]> = {
  academy: [
    { key: 'library', icon: BookOpen, href: '#/12', tone: 'amber' },
    { key: 'eloquence', icon: Mic, href: '#/13', tone: 'indigo' },
    { key: 'media', icon: Music, href: '#/10', tone: 'violet' },
    { key: 'elegance', icon: Gem, href: '#/elegance', tone: 'rose' },
    { key: 'languages', icon: Languages, href: '#/langues', tone: 'ocean' },
    { key: 'workshops', icon: Palette, href: '#/ateliers', tone: 'emerald' },
  ],
  lifestyle: [
    { key: 'recipes', icon: ChefHat, href: '#/recettes', tone: 'coral' },
    { key: 'shopping', icon: Shirt, href: '#/shopping', tone: 'rose' },
    { key: 'scanner', icon: Camera, href: '#/scanner', tone: 'emerald' },
    { key: 'sport', icon: Dumbbell, href: '#/7', tone: 'amber' },
    { key: 'health', icon: HeartPulse, href: '#/8', tone: 'coral' },
    { key: 'work', icon: CalendarDays, href: '#/9', tone: 'ocean' },
    { key: 'notes', icon: NotebookPen, href: '#/11', tone: 'indigo' },
  ],
  community: [
    { key: 'evolution', icon: Sparkles, href: '#/evolution', tone: 'gold' },
    { key: 'share', icon: Share2, href: '#/5/partage', tone: 'violet' },
    { key: 'friends', icon: Users, href: '#/amis', tone: 'emerald' },
    { key: 'messages', icon: MessagesSquare, href: '#/messages', tone: 'ocean' },
    { key: 'challenges', icon: Puzzle, href: '#/defis', tone: 'gold' },
  ],
}

export function Hub({ pillar }: { pillar: Pillar }) {
  const { t } = useTranslation()
  const base = `hubs.${pillar}` as const
  return (
    <>
      <h1>{t(`${base}.title`)}</h1>
      <p className="mut">{t(`${base}.lead`)}</p>
      <ul className="hub" role="list">
        {HUBS[pillar].map(e => {
          const k = `${base}.${e.key}` as `hubs.academy.library`
          const title = t(`${k}.t` as 'hubs.academy.library.t'), gr = currentGrammar(), alt = pillar === 'community' && (e.key === 'evolution' || e.key === 'messages') && gr !== 'f', desc = t((alt ? `hubs.community.${e.key}_${gr}` : `${k}.d`) as 'hubs.academy.library.d')
          const body = (
            <>
              <span className="hub-ic"><Icon of={e.icon} /></span>
              <span className="hub-tx"><b>{title}</b><small>{desc}</small></span>
              {!e.href && <span className="hub-soon">{t('hubs.community.soon')}</span>}
            </>
          )
          return <li key={e.key}>{e.href ? <a className={'hub-it t-' + e.tone} href={e.href}>{body}</a> : <div className={'hub-it off t-' + e.tone} aria-disabled="true">{body}</div>}</li>
        })}
      </ul>
    </>
  )
}
