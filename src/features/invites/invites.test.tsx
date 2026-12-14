// Invitations par lien, notifications éphémères, menu au maintien d'un message.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { challengeLink, captureInvites, clearInvite, friendLink, pendingInvites, shareLink } from './invites'
import { pendingReferral } from '../share/referral'
import { Bubble, EDIT_WINDOW_MS, LONG_PRESS_MS, MessageMenu, canEdit, type MenuActions } from '../social/MessageMenu'
import type { Message } from '../social/api'

beforeEach(() => localStorage.clear())
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

describe('Liens d’invitation', () => {
  it('un lien d’amie vaut aussi parrainage ; un lien de défi est gardé ; l’adresse est nettoyée, le fragment conservé', () => {
    const rs = vi.spyOn(history, 'replaceState')
    captureInvites({ search: '?ref=ab12cd34&defi=k7m2qx', pathname: '/', hash: '#/4' })
    expect(pendingInvites()).toEqual({ friend: 'AB12CD34', challenge: 'K7M2QX' }); expect(pendingReferral()).toBe('AB12CD34'); expect(rs).toHaveBeenCalledWith(null, '', '/#/4')
  })
  it('paramètres malformés ignorés ; l’invitation reste gardée tant qu’elle n’est ni acceptée ni refusée', () => {
    captureInvites({ search: '?ref=<x>&defi=12', pathname: '/', hash: '' }); expect(pendingInvites()).toEqual({})
    captureInvites({ search: '?ref=AB12CD34', pathname: '/', hash: '' }); captureInvites({ search: '', pathname: '/', hash: '' })
    expect(pendingInvites().friend).toBe('AB12CD34'); clearInvite('friend'); expect(pendingInvites()).toEqual({})
  })
  it('liens à partager', () => {
    expect(friendLink('AB12CD34', 'https://app.example/')).toBe('https://app.example/?ref=AB12CD34')
    expect(challengeLink('K7M2QX', 'https://app.example')).toBe('https://app.example/?defi=K7M2QX')
  })
  it('partage : menu du téléphone, sinon lien copié ; annulation sans message d’erreur', async () => {
    const share = vi.fn(async () => undefined); Object.assign(navigator, { share })
    expect(await shareLink({ title: 't', text: 'x', url: 'u' })).toEqual({ ok: true, copied: false })
    Object.assign(navigator, { share: vi.fn(async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }) }) })
    expect(await shareLink({ title: 't', text: 'x', url: 'u' })).toEqual({ ok: false, copied: false })
    const writeText = vi.fn(async () => undefined); Object.assign(navigator, { share: undefined, clipboard: { writeText } })
    expect(await shareLink({ title: 't', text: 'x', url: 'https://l' })).toEqual({ ok: true, copied: true }); expect(writeText).toHaveBeenCalledWith('https://l')
  })
})

const msg = (over: Partial<Message> = {}): Message => ({ id: '00000000-0000-4000-8000-000000000001', conversation_id: '00000000-0000-4000-8000-000000000002', sender_id: '00000000-0000-4000-8000-00000000000a', content: 'Bonjour à toi', created_at: new Date().toISOString(), deleted_at: null, edited_at: null, is_hidden_by_moderation: false, ...over })
const acts = (): MenuActions => ({ paste: vi.fn(), edit: vi.fn(), remove: vi.fn(async () => undefined), block: vi.fn(async () => undefined) })

describe('Menu au maintien d’un message', () => {
  it('appui long (450 ms) ouvre le menu ; un appui court ou un défilement ne l’ouvre pas ; clic droit et clavier ouvrent aussi', () => {
    vi.useFakeTimers()
    const open = vi.fn()
    render(<ol><Bubble m={msg()} mine who="Moi" text="Bonjour" onOpen={open} /></ol>)
    const li = screen.getByRole('listitem')
    fireEvent.pointerDown(li, { clientX: 5, clientY: 5, button: 0 }); act(() => { vi.advanceTimersByTime(LONG_PRESS_MS - 50) }); fireEvent.pointerUp(li); act(() => { vi.advanceTimersByTime(500) })
    expect(open).not.toHaveBeenCalled() // appui court
    fireEvent.pointerDown(li, { clientX: 5, clientY: 5, button: 0 }); fireEvent.pointerMove(li, { clientX: 5, clientY: 40 }); act(() => { vi.advanceTimersByTime(600) })
    expect(open).not.toHaveBeenCalled() // défilement
    fireEvent.pointerDown(li, { clientX: 5, clientY: 5, button: 0 }); act(() => { vi.advanceTimersByTime(LONG_PRESS_MS + 10) })
    expect(open).toHaveBeenCalledTimes(1)
    fireEvent.contextMenu(li); expect(open).toHaveBeenCalledTimes(1) // le menu natif qui suit un appui long n'ouvre pas deux fois
    fireEvent.contextMenu(li); expect(open).toHaveBeenCalledTimes(2) // clic droit
    fireEvent.keyDown(li, { key: 'Enter' }); expect(open).toHaveBeenCalledTimes(3) // clavier
  })
  it('modification : seulement son propre message, dans les 15 minutes, ni supprimé ni retiré', () => {
    const now = Date.now()
    expect(canEdit(msg(), true, now)).toBe(true); expect(canEdit(msg(), false, now)).toBe(false)
    expect(canEdit(msg({ created_at: new Date(now - EDIT_WINDOW_MS - 1000).toISOString() }), true, now)).toBe(false)
    expect(canEdit(msg({ deleted_at: 'x' }), true, now)).toBe(false); expect(canEdit(msg({ is_hidden_by_moderation: true }), true, now)).toBe(false)
  })
  it('mon message : copier, coller, modifier, supprimer (avec confirmation) ; ni signaler ni bloquer', async () => {
    const a = acts(), onClose = vi.fn(), writeText = vi.fn(async () => undefined), readText = vi.fn(async () => 'collé')
    Object.assign(navigator, { clipboard: { writeText, readText } })
    render(<QueryClientProvider client={new QueryClient()}><MessageMenu m={msg()} mine who="Moi" onClose={onClose} act={a} /></QueryClientProvider>)
    expect(screen.queryByRole('button', { name: 'Signaler' })).toBeNull(); expect(screen.queryByRole('button', { name: 'Bloquer' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Copier' })); await waitFor(() => expect(writeText).toHaveBeenCalledWith('Bonjour à toi'))
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' })); expect(a.edit).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' })); expect(a.remove).not.toHaveBeenCalled() // il faut confirmer
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer la suppression' })); await waitFor(() => expect(a.remove).toHaveBeenCalled())
  })
  it('message d’une autre : copier, coller, signaler, bloquer (avec confirmation) ; ni modifier ni supprimer', async () => {
    const a = acts(), readText = vi.fn(async () => 'du texte'); Object.assign(navigator, { clipboard: { writeText: vi.fn(), readText } })
    render(<MessageMenu m={msg({ sender_id: '00000000-0000-4000-8000-00000000000b' })} mine={false} who="Bella" onClose={() => undefined} act={a} />)
    expect(screen.queryByRole('button', { name: 'Modifier' })).toBeNull(); expect(screen.queryByRole('button', { name: 'Supprimer' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Coller' })); await waitFor(() => expect(a.paste).toHaveBeenCalledWith('du texte'))
    fireEvent.click(screen.getByRole('button', { name: 'Bloquer' })); expect(a.block).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Confirmer le blocage de Bella/ })); await waitFor(() => expect(a.block).toHaveBeenCalledWith('00000000-0000-4000-8000-00000000000b'))
  })
  it('message supprimé : seul « Coller » reste ; collage refusé par le navigateur : message utile', async () => {
    Object.assign(navigator, { clipboard: { readText: vi.fn(async () => { throw new Error('refusé') }) } })
    render(<MessageMenu m={msg({ deleted_at: 'x' })} mine who="Moi" onClose={() => undefined} act={acts()} />)
    expect(screen.queryByRole('button', { name: 'Copier' })).toBeNull(); expect(screen.queryByRole('button', { name: 'Supprimer' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Coller' })); await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Collage impossible/))
  })
})
