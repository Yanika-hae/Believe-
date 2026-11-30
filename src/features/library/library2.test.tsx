// Bibliothèque enrichie, lecteur audio persistant, formulaires de publication.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEF, today } from '../../lib'
import type { State } from '../../lib'
import EditorialBooks from './EditorialBooks'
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
  it('offre gratuite : une fiche par mois, la suivante ouvre le paywall', () => {
    const st = live(), pw = vi.fn()
    const p = () => ({ S: st.get(), upd: st.upd, m: null, setM: () => undefined, sub: '', account: { available: true, session: null } as Account, ent: free, paywall: pw })
    const { rerender } = render(<EditorialBooks {...p()} />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Lire la fiche' })[0])
    expect(st.get().libUnlock).toEqual({ month: today().slice(0, 7), id: BOOKS[0].id })
    rerender(<EditorialBooks {...p()} />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Lire la fiche' })[0]) // l'autre fiche
    expect(pw).toHaveBeenCalledWith('library')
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
