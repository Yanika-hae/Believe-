// Kit éditorial : parité des traductions, mascotte (5 états et règle d'état), bouton (i) et feuille du bas, quatre états d'écran, changement de langue.
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n, { setLang } from '../../i18n'
import { fr } from '../../i18n/fr'
import { en } from '../../i18n/en'
import { InfoButton, StateView } from './kit'
import { LION_STATES, Lion, lionStateFor } from './Lion'

afterEach(async () => { cleanup(); await act(async () => { setLang('fr') }) })

const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [p + k] : keys(v as object, p + k + '.')))

describe('Traductions', () => {
  it('le français et l’anglais ont exactement les mêmes clés, sans texte vide', () => {
    expect(keys(en).sort()).toEqual(keys(fr).sort())
    for (const k of keys(en)) expect(i18n.getFixedT('en')(k as 'nav.home')).not.toBe('')
  })
  it('bascule de langue : textes et attribut lang du document', async () => {
    render(<StateView status="error" onRetry={() => undefined} />)
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
    await act(async () => { setLang('en') })
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(document.documentElement.lang).toBe('en')
  })
})

describe('Mascotte Lion', () => {
  it('les 5 états du cahier des charges s’affichent avec une description accessible', () => {
    for (const s of LION_STATES) {
      render(<Lion state={s} />)
      expect(screen.getByRole('img', { name: i18n.t(`lion.${s}`, { name: 'Grâce' }) }).getAttribute('class')).toContain('lion--' + s)
      cleanup()
    }
  })
  it('état selon l’heure et les habitudes du jour', () => {
    expect(lionStateFor({ hour: 22, done: 0, total: 2, missedYesterday: false })).toBe('rest_evening')
    expect(lionStateFor({ hour: 10, done: 2, total: 2, missedYesterday: true })).toBe('success_habit')
    expect(lionStateFor({ hour: 10, done: 0, total: 2, missedYesterday: true })).toBe('soft_encouragement')
    expect(lionStateFor({ hour: 10, done: 1, total: 2, missedYesterday: true })).toBe('idle_welcome')
    expect(lionStateFor({ hour: 10, done: 0, total: 2, missedYesterday: false, calm: true })).toBe('rest_evening')
  })
})

describe('Bouton (i) et feuille du bas', () => {
  it('l’explication est masquée, puis ouverte dans une feuille du bas, puis refermée', () => {
    render(<InfoButton topic="Journée calme"><p>Votre série est gelée.</p></InfoButton>)
    expect(screen.queryByText('Votre série est gelée.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'En savoir plus : Journée calme' }))
    expect(screen.getByRole('dialog', { name: 'Journée calme' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('Quatre états d’écran', () => {
  it('chargement, vide (lion), erreur (non technique), hors ligne (contenu en cache conservé)', () => {
    const { rerender } = render(<StateView status="loading" />)
    expect(screen.getByTestId('skeleton')).toBeTruthy()
    rerender(<StateView status="empty" empty="Aucune tenue cette saison." />)
    expect(screen.getByText('Aucune tenue cette saison.')).toBeTruthy(); expect(screen.getByRole('img', { name: i18n.t('lion.soft_encouragement', { name: 'Grâce' }) })).toBeTruthy()
    rerender(<StateView status="error" />)
    expect(screen.getByRole('alert').textContent).not.toMatch(/error|500|exception|fetch/i)
    rerender(<StateView status="offline"><p>Données en cache</p></StateView>)
    expect(screen.getByRole('status').textContent).toMatch(/Hors ligne/); expect(screen.getByText('Données en cache')).toBeTruthy()
  })
})
