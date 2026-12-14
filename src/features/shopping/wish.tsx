// « Ma liste » : produits du shop gardés sur l'appareil pour plus tard. Acheter = lien vers le site du marchand (via la redirection affiliée).
import { ExternalLink, Heart } from 'lucide-react'
import { tr } from '../../i18n/tr'
import type { State } from '../../lib'
import type { Upd } from '../../ui'
import { Icon } from '../../components/ui/kit'
import { affiliateHref } from './catalog'
import type { ShoppingItem } from './catalog'

export const inWish = (S: Readonly<State>, id: string) => (S.wish ?? []).some(w => w.id === id)
export function toggleWish(upd: Upd, it: Pick<ShoppingItem, 'id' | 'title' | 'merchant_name'>, on: boolean) {
  upd(s => {
    const w = (s.wish ?? []).filter(x => x.id !== it.id)
    if (!on) w.unshift({ id: it.id, t: it.title.slice(0, 160), m: it.merchant_name.slice(0, 80) })
    s.wish = w.slice(0, 200)
  }, on ? tr('Retiré de ma liste.') : tr('Ajouté à ma liste.'))
}

export function WishButton({ S, upd, it }: { S: Readonly<State>; upd: Upd; it: Pick<ShoppingItem, 'id' | 'title' | 'merchant_name'> }) {
  const on = inWish(S, it.id)
  return (
    <button className={'btn alt wish' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggleWish(upd, it, on)}>
      <Icon of={Heart} size={16} /> {on ? tr('Dans ma liste') : tr('Ajouter à ma liste')}
    </button>
  )
}

/** Ma liste : chaque produit garde son lien d'achat vers le site du marchand. */
export function WishList({ S, upd }: { S: Readonly<State>; upd: Upd }) {
  const w = S.wish ?? []
  if (!w.length) return <p className="mut">{tr('Ta liste est vide. Touche « Ajouter à ma liste » sur un produit pour le retrouver ici.')}</p>
  return (
    <ul className="th wish-list">{w.map(x => {
      const href = affiliateHref(x.id)
      return (
        <li key={x.id}>
          <span style={{ flex: 1 }}><b>{x.t}</b><br /><small className="mut">{x.m}</small></span>
          {href && <a className="chip" href={href} target="_blank" rel="noopener noreferrer sponsored" aria-label={'Acheter ' + x.t + ' chez ' + x.m}>{tr('Acheter')} <Icon of={ExternalLink} size={14} /></a>}
          <button className="chip" aria-label={'Retirer ' + x.t + ' de ma liste'} onClick={() => toggleWish(upd, { id: x.id, title: x.t, merchant_name: x.m }, true)}>{tr('Retirer')}</button>
        </li>
      )
    })}</ul>
  )
}
