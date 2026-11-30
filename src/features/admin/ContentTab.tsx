// Back-Office : publication des fiches de lecture (Bibliothèque) et des écoutes (Élan, Louange & Podcasts). Écriture protégée par la base (rôle admin).
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { getSupabase } from '../../infra/supabase'

const lines = (v: string) => v.split('\n').map(x => x.trim()).filter(Boolean)
/** Citations : une par ligne, au format « texte — source ». Une ligne sans source est refusée. */
export const quotesOf = (v: string) => lines(v).map(l => { const i = l.lastIndexOf(' — '); return i > 0 ? { text: l.slice(0, i).trim().replace(/^«\s*|\s*»$/g, ''), source: l.slice(i + 3).trim() } : { text: l, source: '' } })
export const BookForm = z.object({
  domain: z.string().trim().min(2, 'Indiquez le domaine ou le métier.').max(60),
  title: z.string().trim().min(2).max(200), author: z.string().trim().min(2).max(200), summary: z.string().trim().min(20).max(2000),
  key_points_json: z.array(z.string().max(400)).min(1).max(10), takeaways_json: z.array(z.string().max(400)).min(1).max(10),
  debate_topics_json: z.array(z.string().max(400)).max(10),
  quotes_json: z.array(z.object({ text: z.string().min(1).max(400), source: z.string().min(1, 'Indiquez la source de chaque citation (« texte — source »).').max(160) })).max(12),
  current_events_link: z.string().trim().max(600).nullable(), is_premium: z.boolean(),
})
export const MediaForm = z.object({
  type: z.enum(['louange', 'danse', 'podcast', 'elan']), title: z.string().trim().min(2).max(200), author: z.string().trim().max(200).nullable(),
  audio_or_video_url: z.string().url().refine(u => u.startsWith('https://'), 'https requis'), duration_seconds: z.number().int().min(0).max(36_000), is_premium: z.boolean(),
})

export function ContentTab() {
  const qc = useQueryClient()
  const [b, setB] = useState({ title: '', author: '', domain: '', summary: '', points: '', takeaways: '', debates: '', quotes: '', today: '', premium: true })
  const [m, setM] = useState({ type: 'podcast' as z.infer<typeof MediaForm>['type'], title: '', author: '', url: '', minutes: '', premium: false })
  const [msg, setMsg] = useState<{ e?: true; t: string } | null>(null)
  const book = useMutation({
    mutationFn: async () => {
      const p = BookForm.safeParse({ title: b.title, author: b.author, domain: b.domain, summary: b.summary, key_points_json: lines(b.points), takeaways_json: lines(b.takeaways), debate_topics_json: lines(b.debates), quotes_json: quotesOf(b.quotes), current_events_link: b.today.trim() || null, is_premium: b.premium })
      if (!p.success) throw new Error('Fiche incomplète : titre, auteur, résumé (20 caractères au moins), au moins un point clé et un « à retenir ».')
      const sb = getSupabase(); if (!sb) throw new Error('Service indisponible.')
      const { error } = await sb.from('library_books').insert(p.data); if (error) throw new Error('La fiche n’a pas pu être publiée.')
    },
    onSuccess: () => { setMsg({ t: 'Fiche publiée.' }); setB({ title: '', author: '', domain: '', summary: '', points: '', takeaways: '', debates: '', quotes: '', today: '', premium: true }); void qc.invalidateQueries({ queryKey: ['library-books'] }) },
    onError: (e: Error) => setMsg({ e: true, t: e.message }),
  })
  const media = useMutation({
    mutationFn: async () => {
      const p = MediaForm.safeParse({ type: m.type, title: m.title, author: m.author.trim() || null, audio_or_video_url: m.url.trim(), duration_seconds: Math.round(Number(m.minutes.replace(',', '.') || '0') * 60), is_premium: m.premium })
      if (!p.success) throw new Error('Écoute incomplète : titre et adresse https du fichier audio.')
      const sb = getSupabase(); if (!sb) throw new Error('Service indisponible.')
      const { error } = await sb.from('inspiration_media').insert(p.data); if (error) throw new Error('L’écoute n’a pas pu être publiée.')
    },
    onSuccess: () => { setMsg({ t: 'Écoute publiée.' }); setM({ ...m, title: '', author: '', url: '', minutes: '' }); void qc.invalidateQueries({ queryKey: ['inspiration-media'] }) },
    onError: (e: Error) => setMsg({ e: true, t: e.message }),
  })
  const area = (k: 'points' | 'takeaways' | 'debates' | 'quotes', label: string) => <label className="fld">{label} (une ligne par élément)<textarea rows={3} value={b[k]} onChange={e => setB({ ...b, [k]: e.target.value })} /></label>
  return (
    <>
      {msg && <p className={msg.e ? 'ko' : 'ok'} role={msg.e ? 'alert' : 'status'}>{msg.t}</p>}
      <form className="card" onSubmit={e => { e.preventDefault(); book.mutate() }}>
        <h3 style={{ marginTop: 0 }}>Nouvelle fiche de lecture</h3>
        <label className="fld">Titre<input value={b.title} onChange={e => setB({ ...b, title: e.target.value })} /></label>
        <label className="fld">Auteur<input value={b.author} onChange={e => setB({ ...b, author: e.target.value })} /></label>
        <label className="fld">Domaine ou métier (ex. Droit et justice, Santé et soins infirmiers)<input value={b.domain} onChange={e => setB({ ...b, domain: e.target.value })} /></label>
        <label className="fld">Résumé<textarea rows={3} value={b.summary} onChange={e => setB({ ...b, summary: e.target.value })} /></label>
        {area('points', 'Points clés')}{area('takeaways', 'À retenir')}{area('debates', 'Axes de débat')}{area('quotes', 'Citations à retenir, au format « texte — source »')}
        <label className="fld">Lien avec l’actualité<input value={b.today} onChange={e => setB({ ...b, today: e.target.value })} /></label>
        <label className="chk"><input type="checkbox" checked={b.premium} onChange={e => setB({ ...b, premium: e.target.checked })} /><span>Réservée à Believe Pro (1 fiche par mois en gratuit)</span></label>
        <button className="btn" disabled={book.isPending}>Publier la fiche</button>
      </form>
      <form className="card" onSubmit={e => { e.preventDefault(); media.mutate() }}>
        <h3 style={{ marginTop: 0 }}>Nouvelle écoute</h3>
        <label className="fld">Type<select value={m.type} onChange={e => setM({ ...m, type: e.target.value as typeof m.type })}><option value="elan">Élan</option><option value="louange">Louange</option><option value="danse">Danse</option><option value="podcast">Podcast</option></select></label>
        <label className="fld">Titre<input value={m.title} onChange={e => setM({ ...m, title: e.target.value })} /></label>
        <label className="fld">Auteur ou intervenant<input value={m.author} onChange={e => setM({ ...m, author: e.target.value })} /></label>
        <label className="fld">Adresse du fichier audio (https, hébergé chez Believe ou avec autorisation)<input type="url" value={m.url} onChange={e => setM({ ...m, url: e.target.value })} /></label>
        <label className="fld">Durée (minutes)<input inputMode="decimal" value={m.minutes} onChange={e => setM({ ...m, minutes: e.target.value })} /></label>
        <label className="chk"><input type="checkbox" checked={m.premium} onChange={e => setM({ ...m, premium: e.target.checked })} /><span>Réservée à Believe Pro</span></label>
        <button className="btn" disabled={media.isPending}>Publier l’écoute</button>
      </form>
    </>
  )
}
