import { useState } from 'react'
import { today } from '../../lib'
import type { P } from '../../ui'
import { Flash } from '../../ui'
import { InfoButton } from '../../components/ui/kit'
import { tr } from '../../i18n/tr'
import { currentLang } from '../../i18n'
import { norm } from '../../util'
import { ATELIERS, THEMES, searchUrl, type Atelier, type Theme } from './catalog'

/** Ateliers au choix : une ou plusieurs matières, un pas par jour validé par la personne. Retirer un atelier conserve ses jours. */
export default function AteliersPage({ S, upd, m }: P) {
  const [q, setQ] = useState(''), [theme, setTheme] = useState<Theme | ''>('')
  const en = currentLang() === 'en', name = (x: Atelier) => (en ? x.en : x.fr), k = today()
  const mine = ATELIERS.filter(x => S.ateliers?.[x.id]?.on)
  const list = ATELIERS.filter(x => (!theme || x.theme === theme) && norm(name(x)).includes(norm(q.trim())))
  const toggle = (x: Atelier) => upd(s => {
    const all = s.ateliers ?? (s.ateliers = {}), cur = all[x.id] ?? (all[x.id] = { on: false, days: [] })
    cur.on = !cur.on
  })
  const done = (x: Atelier) => upd(s => {
    const cur = s.ateliers?.[x.id]
    if (cur && !cur.days.includes(k)) cur.days = [...cur.days, k].slice(-400)
  }, tr('Pas du jour validé.'))
  return (
    <>
      <div className="ti"><h1>{tr('Ateliers')}</h1><InfoButton topic={tr('Ateliers')}><p>{tr('Choisissez ce que vous voulez apprendre, puis avancez d’un pas par jour. Le lien ouvre une recherche sur YouTube : Believe n’héberge et ne choisit aucune vidéo. Si les notifications sont autorisées, un rappel discret passe à 18 h tant que le pas du jour n’est pas fait.')}</p></InfoButton></div>
      <Flash m={m} />
      {mine.length > 0 && (
        <section aria-label={tr('Mes ateliers')}>
          <h2>{tr('Mes ateliers')}</h2>
          {mine.map(x => {
            const days = S.ateliers?.[x.id]?.days ?? [], ok = days.includes(k)
            return (
              <article className="card atl" key={x.id}>
                <div><b>{name(x)}</b><br /><small className="mut">{days.length} {tr('jour(s) de pratique')}</small></div>
                <div className="row">
                  <button className="btn" disabled={ok} onClick={() => done(x)} aria-label={(ok ? tr('Fait aujourd’hui') : tr('J’ai pratiqué')) + (en ? ': ' : ' : ') + name(x)}>{ok ? tr('Fait aujourd’hui') : tr('J’ai pratiqué')}</button>
                  <a className="btn alt" href={searchUrl(x, en)} target="_blank" rel="noopener noreferrer" aria-label={tr('Trouver une leçon') + (en ? ': ' : ' : ') + name(x)}>{tr('Trouver une leçon')}</a>
                </div>
              </article>
            )
          })}
        </section>
      )}
      <h2>{tr('Choisir')}</h2>
      <input type="search" aria-label={tr('Rechercher un atelier')} placeholder={tr('Rechercher un atelier')} value={q} onChange={e => setQ(e.target.value)} />
      <div className="chips" role="group" aria-label={tr('Thème')}>
        <button className="chip" aria-pressed={theme === ''} onClick={() => setTheme('')}>{tr('Tout')}</button>
        {THEMES.map(t => <button key={t.k} className="chip" aria-pressed={theme === t.k} onClick={() => setTheme(t.k)}>{en ? t.en : t.fr}</button>)}
      </div>
      <div className="chips wrap" role="group" aria-label={tr('Ateliers')}>
        {list.map(x => <button key={x.id} className="chip" aria-pressed={!!S.ateliers?.[x.id]?.on} onClick={() => toggle(x)}>{name(x)}</button>)}
      </div>
      {!list.length && <p className="mut" role="status">{tr('Aucun atelier ne correspond.')}</p>}
    </>
  )
}
