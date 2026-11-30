// Kit d'interface éditorial : feuille du bas, bouton d'information (i), vue à quatre états, icônes au trait fin.
// Règle produit : pas de pavé de texte explicatif à l'écran ; l'explication vit derrière un bouton (i) qui ouvre une feuille du bas.
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Info } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Dialog, Skeleton } from '../../ui'
import { Lion } from './Lion'

/** Icône au trait fin (1,5 px), décorative par défaut. */
export function Icon({ of: C, size = 22, label }: { of: LucideIcon; size?: number; label?: string }) {
  return <C size={size} strokeWidth={1.5} aria-hidden={label ? undefined : true} aria-label={label} role={label ? 'img' : undefined} />
}

export function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <Dialog open={open} onClose={onClose} label={title} sheet>
      <h2 className="font-serif" style={{ marginTop: 0 }}>{title}</h2>
      {children}
      <button className="btn alt" style={{ marginTop: 14, width: '100%' }} onClick={onClose}>{t('info.close')}</button>
    </Dialog>
  )
}

/** Bouton (i) : ouvre une feuille du bas avec l'explication (remplace les paragraphes d'aide permanents). */
export function InfoButton({ topic, children }: { topic: string; children: ReactNode }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="ib" aria-label={t('info.open', { topic })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon of={Info} size={18} />
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={topic}>{children}</BottomSheet>
    </>
  )
}

/** Titre de section avec son bouton (i). */
export function TitleInfo({ level = 2, title, info }: { level?: 1 | 2; title: string; info?: ReactNode }) {
  const H = level === 1 ? 'h1' : 'h2'
  return <div className="ti"><H>{title}</H>{info && <InfoButton topic={title}>{info}</InfoButton>}</div>
}

export function useOnline(): boolean {
  const [on, setOn] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  useEffect(() => {
    const up = () => setOn(true), down = () => setOn(false)
    addEventListener('online', up); addEventListener('offline', down)
    return () => { removeEventListener('online', up); removeEventListener('offline', down) }
  }, [])
  return on
}

export type ViewStatus = 'loading' | 'empty' | 'error' | 'offline' | 'ready'

/**
 * Les quatre états exigés pour chaque écran : chargement (squelette), vide (lion bienveillant), erreur (message non technique, nouvel essai),
 * hors ligne (bandeau, contenu en cache affiché s'il existe).
 */
export function StateView({ status, empty, onRetry, children }: { status: ViewStatus; empty?: ReactNode; onRetry?: () => void; children?: ReactNode }) {
  const { t } = useTranslation()
  if (status === 'loading') return <Skeleton />
  if (status === 'error') return (
    <div className="card st" role="alert">
      <p>{t('states.error')}</p>
      {onRetry && <button className="btn alt" onClick={onRetry}>{t('states.retry')}</button>}
    </div>
  )
  if (status === 'empty') return (
    <div className="card st empty">
      <Lion state="soft_encouragement" size={96} />
      <p>{empty ?? t('states.empty')}</p>
    </div>
  )
  return (
    <>
      {status === 'offline' && <p className="ban" role="status">{t('states.offline')}</p>}
      {children}
    </>
  )
}
