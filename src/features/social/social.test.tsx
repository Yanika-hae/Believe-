// Lot 5 (application) : écrans réservés aux comptes, quiz à deux sur la banque vérifiée, coaching hors ligne.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DEF } from '../../lib'
import { BANK } from '../../quizbank'
import FriendsPage from './FriendsPage'
import MessagesPage from './MessagesPage'
import ChallengesPage, { pickQuiz } from './ChallengesPage'
import CoachCard from '../coach/CoachCard'
import { REPORT_REASONS } from './api'

afterEach(cleanup)
const base = { S: DEF(), upd: () => true, m: null, setM: () => undefined, sub: '' }

describe('Communauté', () => {
  it('sans compte : aucun appel, invitation à se connecter (amis, messagerie, défis)', () => {
    render(<><FriendsPage {...base} /><MessagesPage {...base} /><ChallengesPage {...base} /></>)
    expect(screen.getByText(/L’espace Amis & Stories est disponible avec un compte/)).toBeTruthy()
    expect(screen.getByText(/La messagerie est disponible avec un compte/)).toBeTruthy()
    expect(screen.getByText(/L’espace Jeux & Défis est disponible avec un compte/)).toBeTruthy()
  })
  it('quiz à deux : 5 questions distinctes de la banque vérifiée', () => {
    const ids = pickQuiz(() => 0.3)
    expect(ids).toHaveLength(5); expect(new Set(ids).size).toBe(5)
    expect(ids.every(id => BANK.some(q => q.id === id))).toBe(true)
  })
  it('motifs de signalement proposés', () => {
    expect(REPORT_REASONS).toContain('Harcèlement ou intimidation'); expect(REPORT_REASONS.at(-1)).toBe('Autre')
  })
})

describe('Coaching sportif', () => {
  it('sans compte : une séance prête s’affiche, adaptée à la durée choisie', async () => {
    render(<CoachCard />)
    fireEvent.change(screen.getByLabelText('Durée'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Souplesse' }))
    fireEvent.click(screen.getByRole('button', { name: 'Préparer ma séance' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: /Souplesse · 30 minutes/ })).toBeTruthy())
    expect(screen.getByRole('heading', { name: 'Échauffement' })).toBeTruthy()
    expect(screen.getByText(/Chat-vache/)).toBeTruthy()
  })
})

describe('Anglais', () => {
  it('les écrans de la communauté, du coaching et de la bibliothèque se lisent en anglais, sans clé technique', async () => {
    const { default: i18n } = await import('i18next')
    const { EN } = await import('../../i18n/screens-en')
    await i18n.changeLanguage('en')
    try {
      render(<><FriendsPage {...base} /><MessagesPage {...base} /><ChallengesPage {...base} /><CoachCard /></>)
      expect(screen.getByRole('heading', { level: 1, name: 'Friends & Stories' })).toBeTruthy()
      expect(screen.getByRole('heading', { level: 1, name: 'Messages' })).toBeTruthy()
      expect(screen.getByRole('heading', { level: 1, name: 'Games & Challenges' })).toBeTruthy()
      expect(screen.getByRole('heading', { name: 'My fitness coach' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Prepare my session' })).toBeTruthy()
      expect(screen.getAllByText(/is available with a Believe account/).length).toBe(3)
      expect(screen.queryByText(/Préparer|Amis|défi/i)).toBeNull()
    } finally { await i18n.changeLanguage('fr') }
    expect(Object.values(EN).every(v => v.length > 0 && !/[À-ÿ]{2}.*(votre|tes |ton )/.test(v))).toBe(true)
  })
})
