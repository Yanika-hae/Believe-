// Shopping Élégance : tenues de la saison, par gamme de prix, composition textile toujours indiquée, liens affiliés transparents.
import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { P, Upd } from '../../ui'
import type { State } from '../../lib'
import { WishButton, WishList } from './wish'
import { Icon, InfoButton, StateView, useOnline } from '../../components/ui/kit'
import { AccountCard } from '../auth/AccountCard'
import { AFFILIATE_NOTICE, SEASON_LABEL, TIER_LABEL, affiliateHref, safeImage, seasonOf, useShopping, type PriceTier, type Season, type ShoppingItem } from './catalog'

const eur = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

export function ShoppingCard({ it, S, upd }: { it: ShoppingItem; S?: Readonly<State>; upd?: Upd }) {
  const href = affiliateHref(it.id), img = safeImage(it.image_url)
  return (
    <article className="shop">
      {img ? <img src={img} alt={it.title} loading="lazy" width={320} height={400} /> : <div className="shop-ph" aria-hidden="true" />}
      <div className="shop-tx">
        <h3>{it.title}</h3>
        <p className="mut">{it.merchant_name}{it.price_estimate !== null ? ' · ' + eur(it.price_estimate) : ''}{it.price_tier ? ' · ' + TIER_LABEL[it.price_tier] : ''}</p>
        {it.composition && <p className="comp"><b>Composition :</b> {it.composition}</p>}
        <div className="row">{href && <a className="btn alt" href={href} target="_blank" rel="noopener noreferrer sponsored">Acheter chez {it.merchant_name} <Icon of={ExternalLink} size={16} /></a>}{S && upd && <WishButton S={S} upd={upd} it={it} />}</div>
      </div>
    </article>
  )
}

export default function ShoppingPage({ S, upd, account }: P) {
  const online = useOnline()
  const signed = !!account?.session
  const [space, setSpace] = useState<'elegance' | 'beaute' | 'liste'>('elegance')
  const q = useShopping(space === 'beaute' ? 'beaute' : 'elegance', signed)
  const [season, setSeason] = useState<Season | 'all'>(seasonOf()), [tier, setTier] = useState<PriceTier | 'all'>('all')
  const items = (q.data ?? []).filter(i => (space === 'beaute' || season === 'all' || i.season === season || i.season === 'intemporel' || i.season === null) && (tier === 'all' || i.price_tier === tier))
  const status = !signed ? 'ready' : q.isPending ? 'loading' : q.isError && !q.data ? 'error' : !online ? 'offline' : items.length ? 'ready' : 'empty'
  return (
    <>
      <div className="ti"><h1>Shopping Élégance</h1>
        <InfoButton topic="Shopping Élégance"><p>Des tenues selon la saison, et une sélection beauté : maquillage et soins du corps. Trois gammes de prix ; la composition textile des tenues est toujours indiquée. Garde un produit dans « Ma liste », puis touche « Acheter » pour aller sur le site du marchand.</p><p>{AFFILIATE_NOTICE}</p></InfoButton>
      </div>
      <div className="chips tabs" role="group" aria-label="Rayon">{([['elegance', 'Tenues'], ['beaute', 'Beauté & soins'], ['liste', 'Ma liste (' + (S.wish?.length ?? 0) + ')']] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={space === k} onClick={() => setSpace(k)}>{l}</button>)}</div>
      {space === 'liste' ? <WishList S={S} upd={upd} /> : !signed ? (account?.available ? <AccountCard account={account} /> : <p className="mut">Les sélections du shop sont disponibles avec un compte Believe. En attendant, « Ma liste » fonctionne sur cet appareil.</p>) : (
        <>
          {space === 'elegance' && <div className="chips" role="group" aria-label="Saison">
            {(['all', 'printemps', 'ete', 'automne', 'hiver'] as const).map(s => <button key={s} className="chip" aria-pressed={season === s} onClick={() => setSeason(s)}>{s === 'all' ? 'Toutes saisons' : SEASON_LABEL[s]}</button>)}
          </div>}
          <div className="chips" role="group" aria-label="Gamme de prix">
            {(['all', 'accessible', 'moyen', 'luxe'] as const).map(t => <button key={t} className="chip" aria-pressed={tier === t} onClick={() => setTier(t)}>{t === 'all' ? 'Toutes gammes' : TIER_LABEL[t]}</button>)}
          </div>
          <StateView status={status} empty={space === 'beaute' ? 'Aucun produit beauté dans cette sélection pour le moment.' : 'Aucune tenue dans cette sélection pour le moment. Revenez bientôt : la sélection change chaque jour.'} onRetry={() => void q.refetch()}>
            <div className="shop-grid">{items.map(i => <ShoppingCard key={i.id} it={i} S={S} upd={upd} />)}</div>
          </StateView>
          <p className="mut aff">{AFFILIATE_NOTICE}</p>
        </>
      )}
    </>
  )
}
