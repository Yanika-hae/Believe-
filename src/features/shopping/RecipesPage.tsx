// Recettes & Espace Courses : fiches recettes (catalogue en ligne), liste de courses sur l'appareil, liens affiliés vers les enseignes partenaires.
import { useState } from 'react'
import { ShoppingBasket, Trash2 } from 'lucide-react'
import { uid } from '../../lib'
import type { State } from '../../lib'
import type { P, Upd } from '../../ui'
import { Icon, InfoButton, StateView, useOnline } from '../../components/ui/kit'
import { AccountCard } from '../auth/AccountCard'
import { AFFILIATE_NOTICE, safeImage, useRecipes, useShopping, type Recipe } from './catalog'
import { ShoppingCard } from './ShoppingPage'

const MAX_GROCERIES = 300
const ingName = (x: Recipe['ingredients_json'][number]) => (typeof x === 'string' ? x : (x.qty ? x.qty + ' ' : '') + x.name)

/** Ajoute des articles à la liste de courses sans doublon (comparaison sans casse) ; renvoie le nombre ajouté. */
export function addGroceries(s: State, names: string[]): number {
  const list = s.groceries ?? (s.groceries = [])
  let n = 0
  for (const raw of names) {
    const t = raw.trim().slice(0, 120)
    if (!t || list.length >= MAX_GROCERIES || list.some(g => g.t.toLowerCase() === t.toLowerCase() && !g.done)) continue
    list.push({ id: uid('g'), t, done: false }); n++
  }
  return n
}

function Groceries({ S, upd }: { S: State; upd: Upd }) {
  const [t, setT] = useState('')
  const list = S.groceries ?? []
  return (
    <section className="card" aria-label="Liste de courses">
      <h2><Icon of={ShoppingBasket} size={20} /> Ma liste de courses</h2>
      <form className="row" onSubmit={e => { e.preventDefault(); if (t.trim()) { upd(s => { addGroceries(s, [t]) }, 'Ajouté à la liste.'); setT('') } }}>
        <input aria-label="Article à acheter" placeholder="Ex. 1 kg de riz complet" style={{ flex: '1 1 200px', width: 'auto' }} value={t} onChange={e => setT(e.target.value)} />
        <button className="btn alt">Ajouter</button>
      </form>
      {list.length === 0 ? <p className="mut">Votre liste est vide : ajoutez un article ou les ingrédients d’une recette.</p> : (
        <ul className="th">
          {list.map(g => (
            <li key={g.id}>
              <button className="cb" aria-pressed={g.done} aria-label={'Acheté : ' + g.t} onClick={() => upd(s => { const x = s.groceries?.find(y => y.id === g.id); if (x) x.done = !x.done })}>{g.done ? '✓' : ''}</button>
              <span className={g.done ? 'mut' : ''} style={g.done ? { textDecoration: 'line-through' } : undefined}>{g.t}</span>
            </li>
          ))}
        </ul>
      )}
      {list.some(g => g.done) && <button className="btn alt" onClick={() => upd(s => { s.groceries = (s.groceries ?? []).filter(g => !g.done) }, 'Articles achetés retirés.')}><Icon of={Trash2} size={16} /> Retirer les articles achetés</button>}
    </section>
  )
}

function RecipeCard({ r, S, upd, open, onOpen }: { r: Recipe; S: State; upd: Upd; open: boolean; onOpen: () => void }) {
  const img = safeImage(r.image_url)
  return (
    <article className="card rc">
      {img && <img src={img} alt={r.title} loading="lazy" width={480} height={300} />}
      <h3>{r.title}</h3>
      <p className="mut">{r.prep_time_min} min{r.is_premium ? ' · Believe Pro' : ''}</p>
      <button className="btn alt" aria-expanded={open} onClick={onOpen}>{open ? 'Masquer la fiche' : 'Voir la fiche'}</button>
      {open && (
        <>
          <h4>Ingrédients</h4>
          <ul>{r.ingredients_json.map((x, i) => <li key={i}>{ingName(x)}</li>)}</ul>
          <button className="btn" onClick={() => upd(s => { addGroceries(s, r.ingredients_json.map(ingName)) }, 'Ingrédients ajoutés à votre liste de courses.')}>Ajouter à ma liste de courses</button>
          <h4>Préparation</h4>
          <ol>{r.steps_json.map((x, i) => <li key={i}>{x}</li>)}</ol>
          {Object.keys(r.nutrition_json).length > 0 && <p className="mut">{Object.entries(r.nutrition_json).map(([k, v]) => k + ' : ' + v).join(' · ')}</p>}
        </>
      )}
    </article>
  )
}

export default function RecipesPage({ S, upd, m, account }: P) {
  const online = useOnline(), signed = !!account?.session
  const rq = useRecipes(signed), cq = useShopping('courses', signed)
  const [open, setOpen] = useState<string | null>(null)
  const status = !signed ? 'ready' : rq.isPending ? 'loading' : rq.isError && !rq.data ? 'error' : !online ? 'offline' : (rq.data ?? []).length ? 'ready' : 'empty'
  return (
    <>
      <div className="ti"><h1>Recettes & Espace Courses</h1>
        <InfoButton topic="Recettes & Espace Courses"><p>Des fiches recettes simples et lumineuses, une liste de courses qui reste sur votre appareil, et des suggestions d’enseignes partenaires pour vos achats.</p><p>Pour composer des recettes à partir de vos envies, utilisez le Compagnon Believe dans la rubrique Santé.</p><p>{AFFILIATE_NOTICE}</p></InfoButton>
      </div>
      {m && <p className={m.e ? 'ko' : 'ok'} role="status">{m.t}</p>}
      <Groceries S={S} upd={upd} />
      <h2>Recettes</h2>
      {!signed ? (account?.available ? <AccountCard account={account} /> : <p className="mut">Les fiches recettes sont disponibles avec un compte Believe. Vous pouvez aussi composer des recettes dans la rubrique <a href="#/8">Santé</a>.</p>) : (
        <StateView status={status} empty="Les premières fiches recettes arrivent bientôt." onRetry={() => void rq.refetch()}>
          {(rq.data ?? []).map(r => <RecipeCard key={r.id} r={r} S={S} upd={upd} open={open === r.id} onOpen={() => setOpen(open === r.id ? null : r.id)} />)}
        </StateView>
      )}
      {signed && (cq.data ?? []).length > 0 && (
        <>
          <h2>Chez nos enseignes partenaires</h2>
          <div className="shop-grid">{(cq.data ?? []).map(i => <ShoppingCard key={i.id} it={i} />)}</div>
          <p className="mut aff">{AFFILIATE_NOTICE}</p>
        </>
      )}
    </>
  )
}
