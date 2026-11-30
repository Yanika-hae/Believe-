// Bibliothèque enrichie : fiches éditoriales structurées (résumé, points clés, à retenir, axes de débat, lien avec l'actualité).
// Offre gratuite : 1 fiche débloquée par mois (règle appliquée aussi par la base : unlock_library_book) ; Believe Pro : tout le catalogue.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { today } from '../../lib'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { InfoButton } from '../../components/ui/kit'
import { BOOKS, Book } from '../academy/content'

const Row = z.object({ id: z.string().uuid(), title: z.string(), author: z.string(), domain: z.string().default('Culture générale'), summary: z.string(), key_points_json: z.array(z.string()), takeaways_json: z.array(z.string()), debate_topics_json: z.array(z.string()), quotes_json: z.array(z.object({ text: z.string(), source: z.string() })).default([]), current_events_link: z.string().nullable(), is_premium: z.boolean() })

/** Catalogue : fiches intégrées à l'application, complétées par celles publiées depuis le Back-Office (même identifiant = la version en ligne l'emporte). */
function useCatalog(signed: boolean) {
  const q = useQuery({
    queryKey: ['library-books'], enabled: signed,
    queryFn: async () => {
      const sb = getSupabase(); if (!sb) return []
      const { data, error } = await sb.from('library_books').select('id, title, author, domain, summary, key_points_json, takeaways_json, debate_topics_json, quotes_json, current_events_link, is_premium').order('created_at', { ascending: false }).limit(200)
      if (error) throw new Error('library')
      return z.array(Row).parse(data).map(r => Book.parse({ ...r, key_points: r.key_points_json, takeaways: r.takeaways_json, debate_topics: r.debate_topics_json, quotes: r.quotes_json }))
    },
  })
  const byId = new Map<string, Book>(BOOKS.map(b => [b.id, b]))
  for (const b of q.data ?? []) byId.set(b.id, b)
  return [...byId.values()]
}

export function BookFiche({ b }: { b: Book }) {
  return (
    <div className="fiche">
      <p>{b.summary}</p>
      <h4>Points clés</h4><ul>{b.key_points.map((x, i) => <li key={i}>{x}</li>)}</ul>
      <h4>À retenir</h4><ul>{b.takeaways.map((x, i) => <li key={i}>{x}</li>)}</ul>
      {b.debate_topics.length > 0 && <><h4>Axes de débat</h4><ul>{b.debate_topics.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
      {b.quotes.length > 0 && <><h4>Citations à retenir</h4>{b.quotes.map((x, i) => <figure key={i} className="quote"><blockquote>« {x.text} »</blockquote><figcaption>{b.author.split(',')[0]} · {x.source}</figcaption></figure>)}</>}
      {b.current_events_link && <><h4>Et aujourd’hui</h4><p>{b.current_events_link}</p></>}
    </div>
  )
}

/** Les fiches en ligne ne sont demandées qu'avec un compte ; sans compte, le catalogue intégré suffit (aucune requête). */
export default function EditorialBooks(p: P) {
  return p.account?.session ? <Online {...p} /> : <Shelf {...p} books={BOOKS} />
}

function Online(p: P) {
  return <Shelf {...p} books={useCatalog(true)} />
}

function Shelf({ S, upd, account, ent, paywall, books }: P & { books: readonly Book[] }) {
  const signed = !!account?.session
  const [open, setOpen] = useState<string | null>(null), [dom, setDom] = useState<string>('Tous')
  const domains = ['Tous', ...[...new Set(books.map(b => b.domain))].sort((a, b) => a.localeCompare(b, 'fr'))]
  const shown = dom === 'Tous' ? books : books.filter(b => b.domain === dom)
  const month = today().slice(0, 7), unlocked = S.libUnlock?.month === month ? S.libUnlock.id : null
  const gated = !!account?.available && !!ent && !!paywall && !ent.isPro && (ent.status === 'ready' || ent.status === 'signed_out')
  const read = async (b: Book) => {
    if (!gated || !b.is_premium || unlocked === b.id) return setOpen(open === b.id ? null : b.id)
    if (unlocked) return paywall?.('library')
    const sb = getSupabase()
    if (sb && signed) {
      const { data } = await sb.rpc('unlock_library_book', { p_book: b.id })
      if (data === false) return paywall?.('library')
    }
    upd(s => { s.libUnlock = { month, id: b.id } }, 'Fiche du mois débloquée : « ' + b.title + ' ».')
    setOpen(b.id)
  }
  return (
    <section aria-label="Fiches de lecture">
      <div className="ti"><h2>Fiches de lecture</h2>
        <InfoButton topic="Fiches de lecture"><p>Des fiches rédigées pour Believe, dans tous les domaines et corps de métier (santé, droit, éducation, économie, management, agriculture, arts, communication, sciences, gastronomie, spiritualité…) : l’essentiel du livre, les points clés, ce qu’il faut retenir, des axes de débat et un lien avec l’actualité.</p><p>Offre gratuite : une fiche à débloquer chaque mois. Believe Pro : toutes les fiches.</p></InfoButton>
      </div>
      <div className="chips wrap" role="group" aria-label="Domaine ou métier">{domains.map(x => <button key={x} className="chip" aria-pressed={dom === x} onClick={() => setDom(x)}>{x}</button>)}</div>
      <ul className="th">
        {shown.map(b => (
          <li key={b.id} style={{ display: 'block' }}>
            <div className="card book">
              <h3>{b.title}</h3>
              <p className="mut"><span className="chip-dom">{b.domain}</span> {b.author}{b.is_premium && gated ? (unlocked === b.id ? ' · fiche du mois' : ' · Believe Pro') : ''}</p>
              <button className="btn alt" aria-expanded={open === b.id} onClick={() => void read(b)}>{open === b.id ? 'Refermer la fiche' : 'Lire la fiche'}</button>
              {open === b.id && <BookFiche b={b} />}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
