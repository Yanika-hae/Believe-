// Coach : catalogue d'exercices illustrés, adaptation niveau et âge, retours IA sur la voix (prononciation, éloquence, improvisation).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DEF } from '../../lib'
import { rec } from '../../rec'
import { AGE_BANDS, EXERCISES, LEVELS, adapt, ageBandOf, exerciseById } from '../../../supabase/functions/_shared/exercises'
import { CoachPlan, CoachRequest, COACH_SCHEMA, fallbackPlan } from '../../../supabase/functions/_shared/coach'
import { FeedbackModel, FeedbackRequest, KINDS, MAX_AUDIO_B64, fallbackFeedback, feedbackSystem } from '../../../supabase/functions/_shared/feedback'
import CoachCard from './CoachCard'
import CoachFeedback from './CoachFeedback'

afterEach(() => { cleanup(); rec.st = 'idle'; rec.blob = null; rec.owner = ''; rec.url = '' })

describe('Catalogue d’exercices', () => {
  it('12 exercices, identifiants uniques, deux postures dans la boîte 100 × 100, trois conseils, textes fr et en, une variante par niveau', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(12); expect(new Set(EXERCISES.map(e => e.id)).size).toBe(EXERCISES.length)
    for (const e of EXERCISES) {
      expect(e.poses).toHaveLength(2)
      for (const p of e.poses) for (const [k, v] of Object.entries(p)) if (k !== 'arch') for (const n of v as number[]) expect(n >= 0 && n <= 100).toBe(true)
      expect(e.cues.fr).toHaveLength(3); expect(e.cues.en).toHaveLength(3)
      for (const l of LEVELS) { expect(e.level[l].fr.length).toBeGreaterThan(5); expect(e.level[l].en.length).toBeGreaterThan(5) }
      if (e.impact === 'high') expect(e.gentle).toBeTruthy() // tout exercice à impact a sa version douce
    }
  })
  it('tranches d’âge : jamais l’âge exact ; inconnu ou mineur = aucune', () => {
    expect([ageBandOf(25), ageBandOf(30), ageBandOf(44), ageBandOf(45), ageBandOf(59), ageBandOf(60), ageBandOf(90)]).toEqual(['18-29', '30-44', '30-44', '45-59', '45-59', '60+', '60+'])
    expect([ageBandOf(17), ageBandOf(null), ageBandOf(undefined), ageBandOf(200), ageBandOf(NaN)]).toEqual([null, null, null, null, null])
  })
  it('adaptation : version douce pour les exercices à impact dès 45 ans ou débutante ; durées réduites avec l’âge, allongées avec le niveau', () => {
    const jj = exerciseById('jumping_jacks')!, sq = exerciseById('squat')!
    expect(adapt(jj, 'avancee', '18-29').gentle).toBe(false); expect(adapt(jj, 'avancee', '60+').gentle).toBe(true); expect(adapt(jj, 'debutante', null).gentle).toBe(true)
    expect(adapt(jj, 'avancee', '60+').tip).toMatch(/Sans saut/); expect(adapt(jj, 'avancee', '60+', 'en').tip).toMatch(/No jump/)
    expect(adapt(sq, 'intermediaire', '60+').gentle).toBe(false) // pas d'impact : pas de version douce
    expect(adapt(sq, 'avancee', '18-29').factor).toBeGreaterThan(adapt(sq, 'debutante', '18-29').factor)
    expect(adapt(sq, 'intermediaire', '60+').factor).toBeLessThan(adapt(sq, 'intermediaire', '18-29').factor)
  })
})

describe('Séance du coach sportif', () => {
  it('séance prête valide pour chaque objectif, niveau et tranche d’âge ; chaque exercice du corps de séance a sa figure', () => {
    for (const goal of ['forme', 'force', 'souplesse', 'cardio', 'detente'] as const) for (const level of LEVELS) for (const ageBand of [undefined, ...AGE_BANDS]) {
      const plan = fallbackPlan({ goal, level, minutes: 30, place: 'maison', ageBand })
      expect(CoachPlan.safeParse(plan).success).toBe(true)
      expect(plan.main.every(s => !!exerciseById(s.ex))).toBe(true)
    }
  })
  it('60 ans et plus, cardio : aucune consigne de saut', () => {
    const p = fallbackPlan({ goal: 'cardio', level: 'intermediaire', minutes: 20, place: 'maison', ageBand: '60+' })
    expect(p.main.find(s => s.ex === 'jumping_jacks')?.detail).toMatch(/Sans saut/)
  })
  it('contrat : la tranche d’âge est facultative et stricte ; le schéma impose les exercices du catalogue', () => {
    const base = { goal: 'forme', level: 'debutante', minutes: 20, place: 'maison' }
    expect(CoachRequest.safeParse(base).success).toBe(true); expect(CoachRequest.safeParse({ ...base, ageBand: '60+' }).success).toBe(true)
    expect(CoachRequest.safeParse({ ...base, ageBand: 'vieux' }).success).toBe(false); expect(CoachRequest.safeParse({ ...base, age: 64 }).success).toBe(false)
    expect(JSON.stringify(COACH_SCHEMA)).toContain('squat')
  })
  it('écran : figures des exercices, « Comment faire », case « Adapter à mon âge » seulement si l’âge est connu', async () => {
    const S = DEF(); S.profile = { g: 'F', name: 'Ada', age: 64, h: 170, w: 65, t: 60, ws: 71, lv: 'I', sx: 'F' } as never
    render(<CoachCard S={S} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Adapter à mon âge' }))
    fireEvent.click(screen.getByRole('button', { name: 'Préparer ma séance' }))
    await waitFor(() => expect(screen.getAllByRole('img', { name: /départ puis arrivée/ }).length).toBeGreaterThanOrEqual(4))
    expect(screen.getAllByText('Comment faire').length).toBeGreaterThan(0)
    cleanup(); render(<CoachCard />); expect(screen.queryByRole('checkbox', { name: 'Adapter à mon âge' })).toBeNull()
  })
})

describe('Retours de la coach sur la voix', () => {
  const audio = { mime: 'audio/webm;codecs=opus', data: 'A'.repeat(200) }
  it('demande stricte : types connus, audio obligatoire et borné, rien d’autre', () => {
    for (const kind of KINDS) expect(FeedbackRequest.safeParse({ kind, locale: 'fr', audio }).success).toBe(true)
    expect(FeedbackRequest.safeParse({ kind: 'chant', audio }).success).toBe(false)
    expect(FeedbackRequest.safeParse({ kind: 'improvisation', audio: { mime: 'video/mp4', data: audio.data } }).success).toBe(false)
    expect(FeedbackRequest.safeParse({ kind: 'improvisation', audio: { mime: 'audio/webm', data: 'A'.repeat(MAX_AUDIO_B64 + 1) } }).success).toBe(false)
    expect(FeedbackRequest.safeParse({ kind: 'improvisation', audio: { mime: 'audio/webm', data: '<script>'.repeat(30) } }).success).toBe(false)
    expect(FeedbackRequest.safeParse({ kind: 'improvisation', audio, nom: 'Ada' }).success).toBe(false)
  })
  it('consignes : pas de note chiffrée, pas de jugement d’accent, un exercice suivant ; langue du retour', () => {
    for (const k of KINDS) { const s = feedbackSystem(k, 'fr'); expect(s).toMatch(/Ne donne aucune note chiffrée/); expect(s).toMatch(/accent/); expect(s).toMatch(/UN exercice/) }
    expect(feedbackSystem('pronunciation', 'en')).toMatch(/Answer in English/)
  })
  it('retours de secours valides pour chaque type et chaque langue', () => {
    for (const k of KINDS) for (const l of ['fr', 'en'] as const) expect(FeedbackModel.safeParse(fallbackFeedback(k, l)).success).toBe(true)
  })
  it('panneau : accords demandés d’abord ; sans compte, des conseils prêts (l’enregistrement n’est pas gardé)', async () => {
    const S = DEF(); S.consents.ai = true; S.consents.mic = true
    rec.st = 'done'; rec.blob = new Blob(['x'.repeat(300)], { type: 'audio/webm' }); rec.type = 'audio/webm'; rec.url = 'blob:x'; rec.owner = 'coach-improvisation'
    render(<CoachFeedback kind="improvisation" S={S} upd={() => true} topic="Parle de ton lieu préféré" />)
    fireEvent.click(screen.getByRole('button', { name: 'Obtenir mon retour' }))
    await waitFor(() => expect(screen.getByText('À améliorer')).toBeTruthy())
    expect(screen.getByText(/Structure\./)).toBeTruthy(); expect(screen.getByText(/Conseils prêts/)).toBeTruthy(); expect(rec.blob).toBeNull()
    cleanup(); render(<CoachFeedback kind="pronunciation" S={DEF()} upd={() => true} />)
    expect(screen.getByRole('button', { name: 'J’accepte' })).toBeTruthy() // accord IA demandé avant tout
  })
})
