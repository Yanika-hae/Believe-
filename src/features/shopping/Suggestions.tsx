// Produits du shop suggérés avec une leçon d'Élégance & Soins (étiquettes communes). Rien n'est demandé sans compte.
import type { P } from '../../ui'
import { tr } from '../../i18n/tr'
import { useShopping } from './catalog'
import { ShoppingCard } from './ShoppingPage'

export default function Suggestions({ tags, S, upd, account }: Pick<P, 'S' | 'upd' | 'account'> & { tags: readonly string[] }) {
  if (!tags.length) return null
  if (!account?.session) return <p className="mut sugg-hint">{tr('Avec un compte Believe, des produits du shop adaptés à cette leçon s’affichent ici.')}</p>
  return <Online tags={tags} S={S} upd={upd} />
}

function Online({ tags, S, upd }: Pick<P, 'S' | 'upd'> & { tags: readonly string[] }) {
  const q = useShopping('beaute', true)
  const items = (q.data ?? []).filter(i => i.tags.some(t => tags.includes(t))).slice(0, 4)
  if (!items.length) return null
  return (
    <section className="sugg" aria-label={tr('Produits suggérés')}>
      <h3>{tr('Pour t’accompagner')}</h3>
      <div className="shop-grid">{items.map(i => <ShoppingCard key={i.id} it={i} S={S} upd={upd} />)}</div>
    </section>
  )
}
