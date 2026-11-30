// Pages des piliers Académie, Lifestyle et Communauté : chaque entrée mène à une rubrique existante (aucune fonction perdue).
// Les entrées des lots suivants sont visibles mais marquées « Bientôt », sans lien mort.
import { useTranslation } from 'react-i18next'
import type { LucideIcon } from 'lucide-react'
import { BookOpen, Camera, CalendarDays, ChefHat, Dumbbell, HeartPulse, Languages, Mic, MessagesSquare, Music, NotebookPen, Puzzle, Share2, Shirt, Sparkles, Users } from 'lucide-react'
import { Icon } from '../../components/ui/kit'

type Entry = { key: string; icon: LucideIcon; href: string | null }
type Pillar = 'academy' | 'lifestyle' | 'community'

export const HUBS: Record<Pillar, Entry[]> = {
  academy: [
    { key: 'library', icon: BookOpen, href: '#/12' },
    { key: 'eloquence', icon: Mic, href: '#/13' },
    { key: 'media', icon: Music, href: '#/10' },
    { key: 'elegance', icon: Sparkles, href: null },
    { key: 'languages', icon: Languages, href: null },
  ],
  lifestyle: [
    { key: 'recipes', icon: ChefHat, href: '#/recettes' },
    { key: 'shopping', icon: Shirt, href: '#/shopping' },
    { key: 'scanner', icon: Camera, href: '#/scanner' },
    { key: 'sport', icon: Dumbbell, href: '#/7' },
    { key: 'health', icon: HeartPulse, href: '#/8' },
    { key: 'work', icon: CalendarDays, href: '#/9' },
    { key: 'notes', icon: NotebookPen, href: '#/11' },
  ],
  community: [
    { key: 'share', icon: Share2, href: '#/5/partage' },
    { key: 'friends', icon: Users, href: null },
    { key: 'messages', icon: MessagesSquare, href: null },
    { key: 'challenges', icon: Puzzle, href: null },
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
          const title = t(`${k}.t` as 'hubs.academy.library.t'), desc = t(`${k}.d` as 'hubs.academy.library.d')
          const body = (
            <>
              <span className="hub-ic"><Icon of={e.icon} /></span>
              <span className="hub-tx"><b>{title}</b><small>{desc}</small></span>
              {!e.href && <span className="hub-soon">{t('hubs.community.soon')}</span>}
            </>
          )
          return <li key={e.key}>{e.href ? <a className="hub-it" href={e.href}>{body}</a> : <div className="hub-it off" aria-disabled="true">{body}</div>}</li>
        })}
      </ul>
    </>
  )
}
