// Back-Office V1 (#/admin) : métriques, utilisateurs (statut Free / Pro / Founder, suspension), contenus Shopping (ajout avec image).
// L'accès est protégé par la base (RLS : rôle admin) ; cet écran se contente de ne rien afficher aux autres comptes.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { StateView } from '../../components/ui/kit'
import { getCloudProfile } from '../auth/profile'
import { AdminAction } from '../../../supabase/functions/_shared/admin.ts'
import { ContentTab } from './ContentTab'
import { ModerationTab } from './ModerationTab'
import { PriceTier, Season, SEASON_LABEL, TIER_LABEL, ShoppingItem } from '../shopping/catalog'

const Metrics = z.object({
  users_total: z.number(), users_suspended: z.number(), pro_total: z.number(), dau: z.number(),
  ai_today: z.number(), scans_today: z.number(), ai_30d: z.number(), tokens_30d: z.number(), affiliate_30d: z.record(z.number()),
})
const AdminUser = z.object({ id: z.string().uuid(), email: z.string().nullable(), full_name: z.string().nullable(), subscription_tier: z.enum(['free', 'pro', 'founder']), is_suspended: z.boolean(), created_at: z.string() })
type AdminUser = z.infer<typeof AdminUser>

/** Formulaire d'article : https obligatoire, composition textile exigée pour l'espace Élégance (même règle que la base). */
export const ItemForm = z.object({
  space: z.enum(['courses', 'elegance', 'beaute']),
  tags: z.array(z.string().regex(/^[a-z0-9_-]{2,24}$/, 'Étiquettes : lettres minuscules sans accents, séparées par des virgules.')).max(10).default([]),
  title: z.string().trim().min(2).max(120),
  merchant_name: z.string().trim().min(1).max(80),
  affiliate_url: z.string().url().refine(u => u.startsWith('https://'), 'https requis'),
  season: Season.nullable(),
  price_tier: PriceTier.nullable(),
  price_estimate: z.number().min(0).max(100_000).nullable(),
  composition: z.string().trim().max(200).nullable(),
}).refine(f => f.space !== 'elegance' || (f.composition !== null && f.composition.length > 0), { message: 'La composition textile est obligatoire pour une tenue.', path: ['composition'] })

function useIsAdmin(uid: string | null) {
  return useQuery({
    queryKey: ['me-role', uid], enabled: !!uid,
    queryFn: async () => { const sb = getSupabase(); const p = sb && uid ? await getCloudProfile(sb, uid) : null; return p?.role === 'admin' },
  })
}

function MetricsTab() {
  const q = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: async () => { const sb = getSupabase(); if (!sb) throw new Error('config'); const { data, error } = await sb.rpc('admin_metrics'); if (error) throw new Error('metrics'); return Metrics.parse(data) },
  })
  const m = q.data
  return (
    <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : 'ready'} onRetry={() => void q.refetch()}>
      {m && (
        <>
          <div className="kpi">
            {([['Inscrits', m.users_total], ['Actifs aujourd’hui', m.dau], ['Believe Pro', m.pro_total], ['Suspendus', m.users_suspended], ['Compagnon (aujourd’hui)', m.ai_today], ['Analyses (aujourd’hui)', m.scans_today], ['Requêtes 30 j', m.ai_30d], ['Jetons 30 j', m.tokens_30d]] as const).map(([l, v]) => <div key={l} className="card"><small className="mut">{l}</small><b>{v.toLocaleString('fr-FR')}</b></div>)}
          </div>
          <h3>Clics affiliés (30 jours)</h3>
          {Object.keys(m.affiliate_30d).length ? <ul>{Object.entries(m.affiliate_30d).map(([k, n]) => <li key={k}>{k} : {n}</li>)}</ul> : <p className="mut">Aucun clic sur la période.</p>}
        </>
      )}
    </StateView>
  )
}

function UsersTab() {
  const qc = useQueryClient(), [search, setSearch] = useState(''), [msg, setMsg] = useState<string | null>(null)
  const q = useQuery({
    queryKey: ['admin-users', search],
    queryFn: async (): Promise<AdminUser[]> => {
      const sb = getSupabase(); if (!sb) throw new Error('config')
      let r = sb.from('profiles').select('id, email, full_name, subscription_tier, is_suspended, created_at').order('created_at', { ascending: false }).limit(50)
      const s = search.trim().replace(/[%,()]/g, '')
      if (s) r = r.ilike('email', '%' + s + '%')
      const { data, error } = await r
      if (error) throw new Error('users')
      return z.array(AdminUser).parse(data)
    },
  })
  const act = useMutation({
    mutationFn: async (a: z.infer<typeof AdminAction>) => {
      const sb = getSupabase(); if (!sb) throw new Error('config')
      const { error } = await sb.functions.invoke('admin-users', { body: AdminAction.parse(a) })
      if (error) throw new Error('action')
    },
    onSuccess: () => { setMsg('Modification enregistrée.'); void qc.invalidateQueries({ queryKey: ['admin-users'] }); void qc.invalidateQueries({ queryKey: ['admin-metrics'] }) },
    onError: () => setMsg('La modification n’a pas abouti. Réessayez.'),
  })
  return (
    <>
      <input type="search" aria-label="Rechercher par e-mail" placeholder="Rechercher par e-mail" value={search} onChange={e => setSearch(e.target.value)} style={{ width: '100%' }} />
      {msg && <p role="status" className="mut">{msg}</p>}
      <StateView status={q.isPending ? 'loading' : q.isError ? 'error' : (q.data ?? []).length ? 'ready' : 'empty'} empty="Aucun compte ne correspond." onRetry={() => void q.refetch()}>
        <table className="tbl"><caption className="sr">Comptes</caption>
          <thead><tr><th scope="col">Compte</th><th scope="col">Statut</th><th scope="col">Accès</th></tr></thead>
          <tbody>{(q.data ?? []).map(u => (
            <tr key={u.id}>
              <td>{u.email ?? '—'}<br /><small className="mut">{u.full_name ?? ''} · {new Date(u.created_at).toLocaleDateString('fr-FR')}</small></td>
              <td><select aria-label={'Statut de ' + (u.email ?? u.id)} value={u.subscription_tier} disabled={act.isPending} onChange={e => act.mutate({ action: 'set_tier', user_id: u.id, tier: e.target.value as AdminUser['subscription_tier'] })}>
                <option value="free">Free</option><option value="pro">Pro</option><option value="founder">Founder</option>
              </select></td>
              <td><button className={'chip' + (u.is_suspended ? '' : ' ko')} disabled={act.isPending} onClick={() => { if (confirm(u.is_suspended ? 'Rétablir ce compte ?' : 'Suspendre ce compte ? La personne ne pourra plus se connecter.')) act.mutate({ action: 'suspend', user_id: u.id, suspended: !u.is_suspended }) }}>{u.is_suspended ? 'Rétablir' : 'Suspendre'}</button></td>
            </tr>
          ))}</tbody>
        </table>
      </StateView>
    </>
  )
}

function ShoppingTab() {
  const qc = useQueryClient()
  const [f, setF] = useState({ space: 'elegance' as 'courses' | 'elegance' | 'beaute', tags: '', title: '', merchant_name: '', affiliate_url: '', season: 'intemporel' as z.infer<typeof Season> | '', price_tier: 'moyen' as z.infer<typeof PriceTier> | '', price: '', composition: '' })
  const [file, setFile] = useState<File | null>(null), [er, setEr] = useState<string | null>(null), [ok, setOk] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['admin-shopping'],
    queryFn: async () => { const sb = getSupabase(); if (!sb) throw new Error('config'); const { data, error } = await sb.from('shopping_items').select('id, space, title, season, price_tier, price_estimate, composition, image_url, merchant_name, is_active').order('created_at', { ascending: false }).limit(200); if (error) throw new Error('list'); return z.array(ShoppingItem.and(z.object({ is_active: z.boolean() }))).parse(data) },
  })
  const save = useMutation({
    mutationFn: async () => {
      const parsed = ItemForm.safeParse({ space: f.space, title: f.title, merchant_name: f.merchant_name, affiliate_url: f.affiliate_url, season: f.season || null, price_tier: f.price_tier || null, price_estimate: f.price ? Number(f.price.replace(',', '.')) : null, composition: f.composition.trim() || null, tags: f.tags.split(',').map(t => t.trim()).filter(Boolean) })
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Formulaire incomplet.')
      if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Ajoutez une image JPEG, PNG ou WebP de 5 Mo au plus.')
      const sb = getSupabase(); if (!sb) throw new Error('Service indisponible.')
      const path = crypto.randomUUID() + '.' + file.type.split('/')[1]
      const up = await sb.storage.from('shopping-assets').upload(path, file, { contentType: file.type, upsert: false })
      if (up.error) throw new Error('L’image n’a pas pu être envoyée.')
      const image_url = sb.storage.from('shopping-assets').getPublicUrl(path).data.publicUrl
      const { error } = await sb.from('shopping_items').insert({ ...parsed.data, image_url })
      if (error) { await sb.storage.from('shopping-assets').remove([path]); throw new Error('L’article n’a pas pu être enregistré.') }
    },
    onSuccess: () => { setEr(null); setOk('Article ajouté.'); setFile(null); setF(x => ({ ...x, title: '', affiliate_url: '', price: '', composition: '' })); void qc.invalidateQueries({ queryKey: ['admin-shopping'] }); void qc.invalidateQueries({ queryKey: ['shopping'] }) },
    onError: (e: Error) => { setOk(null); setEr(e.message) },
  })
  const toggle = useMutation({
    mutationFn: async (x: { id: string; is_active: boolean }) => { const sb = getSupabase(); if (!sb) throw new Error('config'); const { error } = await sb.from('shopping_items').update({ is_active: !x.is_active }).eq('id', x.id); if (error) throw new Error('toggle') },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin-shopping'] }); void qc.invalidateQueries({ queryKey: ['shopping'] }) },
  })
  const field = (k: keyof typeof f, label: string, extra: Record<string, string> = {}) => <label className="fld">{label}<input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} /></label>
  return (
    <>
      <form className="card" onSubmit={e => { e.preventDefault(); save.mutate() }}>
        <h3 style={{ marginTop: 0 }}>Nouvel article</h3>
        <label className="fld">Espace<select value={f.space} onChange={e => setF({ ...f, space: e.target.value as 'courses' | 'elegance' | 'beaute' })}><option value="elegance">Shopping Élégance</option><option value="beaute">Beauté & soins</option><option value="courses">Espace Courses</option></select></label>
        <label className="fld">Étiquettes (reliées aux leçons : teint, yeux, levres, demaquillage, pinceaux, spf, hydratation, corps, mains, ongles, parfum, cheveux)<input value={f.tags} onChange={e => setF({ ...f, tags: e.target.value })} placeholder="teint, spf" /></label>
        {field('title', 'Intitulé')}
        {field('merchant_name', 'Marchand')}
        {field('affiliate_url', 'Lien affilié (https)', { type: 'url', inputMode: 'url' })}
        <label className="fld">Saison<select value={f.season} onChange={e => setF({ ...f, season: e.target.value as typeof f.season })}><option value="">—</option>{Season.options.map(s => <option key={s} value={s}>{SEASON_LABEL[s]}</option>)}</select></label>
        <label className="fld">Gamme de prix<select value={f.price_tier} onChange={e => setF({ ...f, price_tier: e.target.value as typeof f.price_tier })}><option value="">—</option>{PriceTier.options.map(t => <option key={t} value={t}>{TIER_LABEL[t]}</option>)}</select></label>
        {field('price', 'Prix indicatif (€)', { inputMode: 'decimal' })}
        {field('composition', 'Composition textile')}
        <label className="fld">Image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
        {er && <p className="ko" role="alert">{er}</p>}{ok && <p className="ok" role="status">{ok}</p>}
        <button className="btn" disabled={save.isPending}>{save.isPending ? 'Enregistrement…' : 'Ajouter l’article'}</button>
      </form>
      <StateView status={list.isPending ? 'loading' : list.isError ? 'error' : (list.data ?? []).length ? 'ready' : 'empty'} empty="Aucun article pour le moment." onRetry={() => void list.refetch()}>
        <ul className="th">{(list.data ?? []).map(x => (
          <li key={x.id}><span style={{ flex: 1 }}><b>{x.title}</b> <small className="mut">{x.merchant_name} · {x.space === 'elegance' ? 'Élégance' : x.space === 'beaute' ? 'Beauté' : 'Courses'}{x.composition ? ' · ' + x.composition : ''}</small></span>
            <button className="chip" onClick={() => toggle.mutate({ id: x.id, is_active: x.is_active })}>{x.is_active ? 'Masquer' : 'Publier'}</button></li>
        ))}</ul>
      </StateView>
    </>
  )
}

export default function AdminPage({ account }: P) {
  const uid = account?.session?.user.id ?? null
  const admin = useIsAdmin(uid)
  const [tab, setTab] = useState<'metrics' | 'users' | 'moderation' | 'shopping' | 'content'>('metrics')
  if (!uid || admin.isPending) return <><h1>Back-Office</h1>{uid ? <StateView status="loading" /> : <p className="mut">Accès réservé.</p>}</>
  if (!admin.data) return <><h1>Back-Office</h1><p className="mut">Accès réservé.</p></>
  return (
    <>
      <h1>Back-Office</h1>
      <div className="chips" role="tablist" aria-label="Section">
        {([['metrics', 'Métriques'], ['users', 'Utilisateurs'], ['moderation', 'Modération'], ['shopping', 'Contenus Shopping'], ['content', 'Bibliothèque et écoutes']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className="chip" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'metrics' && <MetricsTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'shopping' && <ShoppingTab />}
      {tab === 'moderation' && <ModerationTab />}
      {tab === 'content' && <ContentTab />}
    </>
  )
}
