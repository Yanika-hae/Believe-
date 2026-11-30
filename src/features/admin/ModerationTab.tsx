// Back-Office V2 : file de modération (DSA) et statistiques sociales. Chaque décision est motivée (exposé des motifs transmis
// à la personne concernée), journalisée, et passe par la fonction serveur admin-moderate.
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { getSupabase } from '../../infra/supabase'
import { StateView } from '../../components/ui/kit'
import { Moderate } from '../../../supabase/functions/_shared/moderation'

const Report = z.object({ id: z.string().uuid(), target_type: z.enum(['story', 'message', 'user']), target_id: z.string().uuid(), reason: z.string(), status: z.string(), created_at: z.string() })
type Report = z.infer<typeof Report>
const Social = z.object({ wau: z.number(), mau: z.number(), new_7d: z.number(), retained_7d: z.number(), cohort_7d: z.number(), stories_live: z.number(), messages_7d: z.number(), friendships: z.number(), reports_pending: z.number(), challenges_active: z.number() })
const TYPE = { story: 'Story', message: 'Message', user: 'Compte' } as const

export function SocialMetrics() {
  const q = useQuery({ queryKey: ['admin-social'], queryFn: async () => { const sb = getSupabase(); if (!sb) throw new Error('config'); const { data, error } = await sb.rpc('admin_social_metrics'); if (error) throw error; return Social.parse(data) } })
  const m = q.data
  const ret = m && m.cohort_7d ? Math.round((100 * m.retained_7d) / m.cohort_7d) + ' %' : '—'
  return (
    <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : 'ready'} onRetry={() => void q.refetch()}>
      {m && <dl className="kpis">{([['Actives 7 jours', m.wau], ['Actives 30 jours', m.mau], ['Nouvelles (7 j)', m.new_7d], ['Rétention à 7 jours', ret], ['Stories en ligne', m.stories_live], ['Messages (7 j)', m.messages_7d], ['Amitiés', m.friendships], ['Défis en cours', m.challenges_active], ['Signalements à traiter', m.reports_pending]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    </StateView>
  )
}

export function ModerationTab() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['reports'], queryFn: async () => { const sb = getSupabase(); if (!sb) throw new Error('config'); const { data, error } = await sb.from('moderation_reports').select('id, target_type, target_id, reason, status, created_at').eq('status', 'pending').order('created_at').limit(100); if (error) throw error; return z.array(Report).parse(data) } })
  return (
    <>
      <h2>Statistiques</h2>
      <SocialMetrics />
      <h2>Signalements à traiter</h2>
      <p className="mut">Délai cible : 24 heures. Chaque décision est motivée : le motif est transmis à la personne concernée, qui peut contester.</p>
      <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : q.data?.length ? 'ready' : 'empty'} empty="Aucun signalement en attente." onRetry={() => void q.refetch()}>
        <ul className="th">{(q.data ?? []).map(r => <li key={r.id} style={{ display: 'block' }}><Item r={r} onDone={() => void qc.invalidateQueries({ queryKey: ['reports'] })} /></li>)}</ul>
      </StateView>
    </>
  )
}

function Item({ r, onDone }: { r: Report; onDone: () => void }) {
  const sb = getSupabase()!
  const preview = useQuery({
    queryKey: ['report-target', r.id],
    queryFn: async (): Promise<{ text?: string; img?: string }> => {
      if (r.target_type === 'message') { const { data } = await sb.from('messages').select('content').eq('id', r.target_id).maybeSingle(); return { text: data?.content ?? 'Message introuvable (supprimé ?)' } }
      if (r.target_type === 'story') {
        const { data } = await sb.from('stories').select('media_url').eq('id', r.target_id).maybeSingle()
        if (!data) return { text: 'Story expirée ou supprimée.' }
        const u = await sb.storage.from('stories-media').createSignedUrl(data.media_url, 120)
        return { img: u.data?.signedUrl }
      }
      return { text: 'Compte signalé.' }
    },
  })
  const [note, setNote] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const decide = async (decision: 'remove' | 'dismiss' | 'suspend') => {
    const p = Moderate.safeParse({ report_id: r.id, decision, note })
    if (!p.success) return setErr('Écris le motif de la décision (10 caractères au moins).')
    setBusy(true); setErr('')
    const { error } = await sb.functions.invoke('admin-moderate', { body: p.data })
    setBusy(false)
    if (error) return setErr('Décision non enregistrée. Réessaie.')
    onDone()
  }
  return (
    <div className="card report">
      <p><b>{TYPE[r.target_type]}</b> · {new Date(r.created_at).toLocaleString('fr-FR')}<br /><span className="mut">Motif du signalement : {r.reason}</span></p>
      {preview.data?.img ? <img src={preview.data.img} alt="Story signalée" className="report-img" /> : <blockquote>{preview.data?.text ?? 'Chargement…'}</blockquote>}
      <label className="fld">Motif de la décision (transmis à la personne)<textarea rows={2} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="row">
        <button className="btn danger" disabled={busy} onClick={() => void decide('remove')}>Retirer le contenu</button>
        <button className="btn alt" disabled={busy} onClick={() => void decide('suspend')}>Suspendre le compte</button>
        <button className="btn alt" disabled={busy} onClick={() => void decide('dismiss')}>Classer sans suite</button>
      </div>
      {err && <p className="ko" role="alert">{err}</p>}
    </div>
  )
}
