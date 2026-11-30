// Bibliothèque enrichie, lecteur audio persistant, formulaires de publication.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEF, today } from '../../lib'
import type { State } from '../../lib'
import EditorialBooks from './EditorialBooks'
import { accessOf, picksOfDay } from './daily'
import { FICHE_SCHEMA, FicheModel, FicheRequest, lookupKey } from '../../../supabase/functions/_shared/fiche'
import { BOOKS } from '../academy/content'
import { MiniPlayer, playTrack, savedPos, stopPlayer } from '../media/player'
import { BookForm, MediaForm } from '../admin/ContentTab'
import type { Account } from '../auth/useAccount'
import type { Entitlement } from '../billing/useEntitlement'

afterEach(() => { cleanup(); localStorage.clear() })
const live = () => { let s = DEF(); const upd = vi.fn((f: (x: State) => void) => { const n: State = JSON.parse(JSON.stringify(s)); f(n); s = n; return true }); return { get: () => s, upd } }
const free: Entitlement = { status: 'signed_out', isPro: false, tier: 'free', trialEndsAt: null, refresh: async () => false }

describe('Fiches de lecture', () => {
  it('fiche structurée : résumé, points clés, à retenir, axes de débat, actualité', () => {
    const st = live()
    render(<EditorialBooks S={st.get()} upd={st.upd} m={null} setM={() => undefined} sub="" />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Lire la fiche' })[0])
    for (const h of ['Points clés', 'À retenir', 'Axes de débat', 'Et aujourd’hui']) expect(screen.getByRole('heading', { name: h })).toBeTruthy()
  })
  it('offre gratuite : sélection du jour (une par domaine), une fiche au choix par jour, gardée ensuite ; le reste ouvre le paywall', () => {
    const st = live(), pw = vi.fn()
    const p = () => ({ S: st.get(), upd: st.upd, m: null, setM: () => undefined, sub: '', account: { available: true, session: null } as Account, ent: free, paywall: pw })
    const { rerender } = render(<EditorialBooks {...p()} />)
    const picks = picksOfDay(BOOKS, today())
    expect(picks.length).toBe(new Set(BOOKS.map(b => b.domain)).size)
    const choose = screen.getAllByRole('button', { name: 'Choisir cette fiche' })
    expect(choose).toHaveLength(picks.length)
    fireEvent.click(choose[0])
    expect(st.get().libDay).toEqual({ day: today(), id: picks[0].id }); expect(st.get().libKept).toEqual([picks[0].id])
    rerender(<EditorialBooks {...p()} />)
    expect(screen.queryAllByRole('button', { name: 'Choisir cette fiche' })).toHaveLength(0)
    fireEvent.click(screen.getAllByRole('button', { name: 'Lire la fiche' })[1]) // une autre fiche du jour
    expect(pw).toHaveBeenCalledWith('library')
  })
  it('le lendemain : nouvelle sélection, nouveau choix possible, la fiche d’hier reste dans « Mes fiches »', () => {
    const d1 = '2026-12-01', d2 = '2026-12-02'
    const a = picksOfDay(BOOKS, d1).map(b => b.id), b = picksOfDay(BOOKS, d2).map(b => b.id)
    expect(a).not.toEqual(b)
    expect(picksOfDay(BOOKS, d1).map(x => x.id)).toEqual(a) // stable toute la journée
    expect(accessOf({ gated: true, id: a[0], day: d2, picks: b, chosen: { day: d1, id: a[0] }, kept: [a[0]] })).toBe('kept')
    expect(accessOf({ gated: true, id: b[1], day: d2, picks: b, chosen: { day: d1, id: a[0] }, kept: [a[0]] })).toBe('choose')
    expect(accessOf({ gated: true, id: b[1], day: d2, picks: b, chosen: { day: d2, id: b[0] }, kept: [a[0], b[0]] })).toBe('locked')
    expect(accessOf({ gated: false, id: b[1], day: d2, picks: b, kept: [] })).toBe('open')
  })
})

describe('Lecteur persistant', () => {
  it('mini-lecteur présent pendant l’écoute ; reprise à la dernière position ; fermeture', () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
    localStorage.setItem('believe:media-pos', JSON.stringify({ t1: 125 }))
    render(<MiniPlayer />)
    expect(screen.queryByRole('region', { name: 'Lecteur audio' })).toBeNull()
    act(() => { playTrack({ id: 't1', title: 'Élan du matin', author: 'Believe', url: 'https://abc.supabase.co/a.mp3' }) })
    expect(screen.getByRole('region', { name: 'Lecteur audio' }).textContent).toContain('Élan du matin')
    expect(screen.getByText(/2:05/)).toBeTruthy()
    act(() => { stopPlayer() })
    expect(screen.queryByRole('region', { name: 'Lecteur audio' })).toBeNull()
    expect(savedPos()).toHaveProperty('t1')
  })
})

describe('Publication (Back-Office)', () => {
  it('fiche : points clés et « à retenir » exigés ; écoute : adresse https exigée', () => {
    const ok = { title: 'Titre', author: 'Auteur', domain: 'Droit et justice', summary: 'Un résumé suffisamment long pour être utile.', key_points_json: ['a'], takeaways_json: ['b'], debate_topics_json: [], quotes_json: [], current_events_link: null, is_premium: true }
    expect(BookForm.safeParse(ok).success).toBe(true); expect(BookForm.safeParse({ ...ok, key_points_json: [] }).success).toBe(false)
    expect(MediaForm.safeParse({ type: 'podcast', title: 'Épisode 1', author: null, audio_or_video_url: 'https://x.supabase.co/e1.mp3', duration_seconds: 600, is_premium: false }).success).toBe(true)
    expect(MediaForm.safeParse({ type: 'podcast', title: 'Épisode 1', author: null, audio_or_video_url: 'http://x/e1.mp3', duration_seconds: 600, is_premium: false }).success).toBe(false)
  })
})

describe('Fiche pour n’importe quel livre (Believe Pro)', () => {
  it('clé de recherche normalisée : même œuvre = même fiche', () => {
    expect(lookupKey('Le Petit Prince', 'Antoine de Saint-Exupéry')).toBe(lookupKey(' le petit prince ', 'ANTOINE DE SAINT EXUPERY'))
    expect(lookupKey('Les Misérables', 'Victor Hugo')).not.toBe(lookupKey('Les Misérables', 'Autre'))
  })
  it('réponse du modèle strictement validée : livre inconnu signalé, aucune citation demandée', () => {
    const ok = { known: true, title: 'Les Misérables', author: 'Victor Hugo', domain: 'Littérature', summary: 'Jean Valjean, ancien forçat, devient un homme bon grâce au pardon d’un évêque, dans la France du XIXe siècle.', key_points: ['Le pardon transforme.', 'La misère sociale.', 'La justice et la loi.'], takeaways: ['La miséricorde change une vie.', 'Voir la dignité de chacun.'], debate_topics: ['La loi est-elle toujours juste ?'], current_events_link: 'Pauvreté, réinsertion et justice restent des débats actuels.' }
    expect(FicheModel.safeParse(ok).success).toBe(true)
    expect(FicheModel.safeParse({ ...ok, domain: 'Magie' }).success).toBe(false)
    expect(FicheModel.safeParse({ ...ok, key_points: ['un'] }).success).toBe(false)
    expect(JSON.stringify(FICHE_SCHEMA)).not.toMatch(/quote|citation/i)
    expect(FicheRequest.safeParse({ title: 'X', author: 'Y' }).success).toBe(false)
    expect(FicheRequest.safeParse({ title: 'Titre', author: 'Auteur', extra: 1 }).success).toBe(false)
  })
})

