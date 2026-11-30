// Sélection Believe (YouTube) : identifiants valides, lecteur officiel chargé seulement au clic, ajout à la bonne playlist.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { DEF } from '../../lib'
import type { State } from '../../lib'
import MediaPage from '../../MediaPage'
import { CHANNELS, SELECTION } from './Selection'
import { embedList } from '../../media'

afterEach(() => { cleanup(); localStorage.clear() })

describe('Sélection Believe', () => {
  it('contenu : identifiants YouTube uniques, les 4 familles présentes', () => {
    expect(new Set(SELECTION.map(v => v.id)).size).toBe(SELECTION.length)
    expect(new Set(SELECTION.map(v => v.type))).toEqual(new Set(['louange', 'danse', 'podcast', 'elan']))
  })
  it('aucun lecteur ni requête avant le clic ; « Regarder » ouvre le lecteur youtube-nocookie ; « Ajouter » range dans la bonne playlist', () => {
    let s = DEF()
    const upd = (f: (x: State) => void) => { const n: State = JSON.parse(JSON.stringify(s)); f(n); s = n }
    const { container, rerender } = render(<MediaPage S={s} upd={upd} m={null} setM={() => undefined} />)
    expect(container.querySelector('iframe')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Regarder Souffle' }))
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/NM-eXztJFc4?rel=0&playsinline=1&autoplay=1')
    fireEvent.click(within(screen.getByRole('group', { name: 'Type de vidéo' })).getByRole('button', { name: 'Danse' }))
    fireEvent.click(screen.getByRole('button', { name: /^Ajouter Praise workout débutante/ }))
    rerender(<MediaPage S={s} upd={upd} m={null} setM={() => undefined} />)
    expect(s.playlist).toEqual([{ id: 'mjL5IbjuIoA', t: 'Praise workout débutante · Praise dance workout', k: 'danse' }])
  })
  it('métiers, débats, actualité : chaînes officielles toujours à jour (liste des dernières vidéos), lecteur sans cookies', () => {
    expect(new Set(CHANNELS.map(c => c.type))).toEqual(new Set(['actualite', 'debat', 'metiers', 'podcast']))
    expect(embedList(CHANNELS[0].list, false)).toBe('https://www.youtube-nocookie.com/embed/videoseries?list=' + CHANNELS[0].list + '&rel=0&playsinline=1')
    expect(() => embedList('x"onload=', false)).toThrow()
    let s = DEF()
    const upd = (f: (x: State) => void) => { const n: State = JSON.parse(JSON.stringify(s)); f(n); s = n }
    const { container } = render(<MediaPage S={s} upd={upd} m={null} setM={() => undefined} />)
    fireEvent.click(within(screen.getByRole('group', { name: 'Type de vidéo' })).getByRole('button', { name: 'Actualité' }))
    fireEvent.click(screen.getByRole('button', { name: 'Regarder Le journal du monde' }))
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain('/embed/videoseries?list=UUCCPCZNChQdGa9EkATeye4g')
  })
})
