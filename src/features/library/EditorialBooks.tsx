// Bibliothèque enrichie : fiches éditoriales structurées (résumé, points clés, à retenir, axes de débat, lien avec l'actualité).
// Offre gratuite : une fiche par mois, au choix dans tous les domaines, gardée ensuite (règle appliquée aussi par la base :
// unlock_library_book) ; des suggestions qui changent chaque jour ; Believe Pro : tout le catalogue, et une fiche pour n'importe quel livre (fonction serveur library-fiche).
import { useState } from 'react'
import { tr } from '../../i18n/tr'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { today } from '../../lib'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { InfoButton } from '../../components/ui/kit'
import { BOOKS, Book } from '../academy/content'
import { accessOf, picksOfDay } from './daily'
import { FICHE_ERR, requestFiche } from './fiche'

const Row = z.object({ id: z.string().uuid(), title: z.string(), author: z.string(), domain: z.string().default(tr('Culture générale')), summary: z.string(), key_points_json: z.array(z.string()), takeaways_json: z.array(z.string()), debate_topics_json: z.array(z.string()), quotes_json: z.array(z.object({ text: z.string(), source: z.string() })).default([]), current_events_link: z.string().nullable(), is_premium: z.boolean() })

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
      <h4>{tr('Points clés')}</h4><ul>{b.key_points.map((x, i) => <li key={i}>{x}</li>)}</ul>
      <h4>{tr('À retenir')}</h4><ul>{b.takeaways.map((x, i) => <li key={i}>{x}</li>)}</ul>
      {b.debate_topics.length > 0 && <><h4>{tr('Axes de débat')}</h4><ul>{b.debate_topics.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
      {b.quotes.length > 0 && <><h4>{tr('Citations à retenir')}</h4>{b.quotes.map((x, i) => <figure key={i} className="quote"><blockquote>« {x.text} »</blockquote><figcaption>{b.author.split(',')[0]} · {x.source}</figcaption></figure>)}</>}
      {b.current_events_link && <><h4>{tr('Et aujourd’hui')}</h4><p>{b.current_events_link}</p></>}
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
  const day = today(), month = day.slice(0, 7)
  const [open, setOpen] = useState<string | null>(null), [dom, setDom] = useState<string>(tr('Tous')), [all, setAll] = useState(false)
  const gated = !!account?.available && !!ent && !!paywall && !ent.isPro && (ent.status === 'ready' || ent.status === 'signed_out')
  const picks = picksOfDay(books, day), pickIds = picks.map(b => b.id)
  const kept = S.libKept ?? []
  const chosen = S.libUnlock
  const acc = (b: Book) => accessOf({ gated, id: b.id, month, chosen, kept })
  const domains = [tr('Tous'), ...[...new Set(books.map(b => b.domain))].sort((a, b) => a.localeCompare(b, 'fr'))]
  const byDom = (l: readonly Book[]) => (dom === tr('Tous') ? l : l.filter(b => b.domain === dom))
  const read = async (b: Book) => {
    const a = acc(b)
    if (a === 'open' || a === 'month' || a === 'kept') return setOpen(open === b.id ? null : b.id)
    if (a === 'locked') return paywall?.('library')
    const sb = getSupabase()
    if (sb && signed) {
      const { data } = await sb.rpc('unlock_library_book', { p_book: b.id })
      if (data === false) return paywall?.('library')
    }
    upd(s => { s.libUnlock = { month, id: b.id }; s.libKept = [...new Set([...(s.libKept ?? []), b.id])].slice(-5000) }, 'Ta fiche du mois : « ' + b.title + ' ». Elle reste dans « Mes fiches ».')
    setOpen(b.id)
  }
  const label = (b: Book) => { const a = acc(b); return a === 'month' ? ' · ta fiche du mois' : a === 'kept' ? ' · dans mes fiches' : a === 'choose' ? ' · au choix ce mois-ci' : a === 'locked' ? ' · Believe Pro' : '' }
  const card = (b: Book) => (
    <li key={b.id} style={{ display: 'block' }}>
      <div className="card book">
        <h3>{b.title}</h3>
        <p className="mut"><span className="chip-dom">{b.domain}</span> {b.author}{label(b)}</p>
        <button className="btn alt" aria-expanded={open === b.id} onClick={() => void read(b)}>{open === b.id ? tr('Refermer la fiche') : acc(b) === 'choose' ? tr('Choisir cette fiche') : tr('Lire la fiche')}</button>
        {open === b.id && <BookFiche b={b} />}
      </div>
    </li>
  )
  const mine = books.filter(b => kept.includes(b.id) || (chosen?.month === month && chosen.id === b.id))
  return (
    <section aria-label={tr('Fiches de lecture')}>
      <div className="ti"><h2>{tr('Fiches de lecture')}</h2>
        <InfoButton topic={tr('Fiches de lecture')}><p>Des fiches rédigées pour Believe, dans tous les domaines et corps de métier (santé, droit, éducation, économie, management, agriculture, arts, communication, sciences, gastronomie, spiritualité…) : l’essentiel du livre, les points clés, ce qu’il faut retenir, des citations, des axes de débat et un lien avec l’actualité.</p><p>Offre gratuite : une fiche par mois, au choix dans tous les domaines, que tu gardes ensuite ; chaque jour, de nouvelles suggestions. Believe Pro : toutes les fiches, et une fiche pour n’importe quel livre ou auteur.</p></InfoButton>
      </div>
      <div className="chips wrap" role="group" aria-label={tr('Domaine ou métier')}>{domains.map(x => <button key={x} className="chip" aria-pressed={dom === x} onClick={() => setDom(x)}>{x}</button>)}</div>
      {!gated ? (
        <>
          {signed && ent?.isPro && <AnyBook onReady={id => setOpen(id)} />}
          <ul className="th">{byDom(books).map(card)}</ul>
        </>
      ) : (
        <>
          <p className="mut">{chosen?.month === month ? tr('Ta fiche du mois est choisie. Le mois prochain, tu en choisiras une nouvelle.') : tr('Choisis ta fiche du mois, dans le domaine que tu veux.')}</p>
          <h3>{tr('Suggestions du jour')}</h3>
          <ul className="th">{byDom(picks).map(card)}</ul>
          {mine.length > 0 && <><h3>{tr('Mes fiches')}</h3><ul className="th">{byDom(mine).filter(b => !pickIds.includes(b.id)).map(card)}</ul></>}
          {!all ? <button className="btn alt" onClick={() => setAll(true)}>Voir toutes les fiches ({books.length})</button> : <><h3>{tr('Toutes les fiches')}</h3><ul className="th">{byDom(books.filter(b => !pickIds.includes(b.id) && !kept.includes(b.id))).map(card)}</ul></>}
        </>
      )}
    </section>
  )
}

/** Believe Pro : une fiche pour n'importe quel livre ou auteur, créée à la demande puis mise en commun. */
function AnyBook({ onReady }: { onReady: (id: string) => void }) {
  const qc = useQueryClient()
  const [t, setT] = useState(''), [a, setA] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ t: string; e?: 1 } | null>(null)
  const go = async () => {
    const sb = getSupabase(); if (!sb) return
    if (t.trim().length < 2 || a.trim().length < 2) return setMsg({ e: 1, t: tr('Indique le titre et l’auteur.') })
    setBusy(true); setMsg(null)
    const r = await requestFiche(sb, { title: t.trim(), author: a.trim() })
    setBusy(false)
    if (r.kind === 'ok') { await qc.invalidateQueries({ queryKey: ['library-books'] }); setMsg({ t: 'Fiche prête : « ' + r.title + ' ».' }); setT(''); setA(''); onReady(r.id) }
    else setMsg({ e: 1, t: tr(FICHE_ERR[r.code] ?? 'La fiche n’a pas pu être préparée. Réessaie dans un moment.') })
  }
  return (
    <form className="card any-book" onSubmit={e => { e.preventDefault(); void go() }}>
      <h3>{tr('Une fiche pour n’importe quel livre')}</h3>
      <p className="mut">{tr('Believe Pro : indique un titre et son auteur, dans le domaine de ton choix. La fiche est préparée pour toi puis ajoutée à la Bibliothèque.')}</p>
      <label className="fld">{tr('Titre')}<input value={t} maxLength={160} onChange={e => setT(e.target.value)} /></label>
      <label className="fld">{tr('Auteur')}<input value={a} maxLength={120} onChange={e => setA(e.target.value)} /></label>
      <button className="btn" disabled={busy} aria-busy={busy}>{busy ? tr('Préparation de la fiche…') : tr('Préparer la fiche')}</button>
      {msg && <p className={msg.e ? 'ko' : 'ok'} role="status">{msg.t}</p>}
    </form>
  )
}
