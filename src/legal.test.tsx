// Pages légales : sections exigées par le cahier des charges (section 5), aucune identité inventée, ouverture directe d'une section.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import Legal from './LegalPage'

afterEach(() => cleanup())
const text = () => document.body.textContent ?? ''

describe('Pages légales', () => {
  it('les six sections : mentions, CGU, CGV, confidentialité, affiliation, transparence IA', () => {
    render(<Legal />)
    for (const s of ['Mentions légales', 'Conditions d’utilisation', 'Conditions générales de vente (Believe Pro)', 'Politique de confidentialité', 'Affiliation et publicité', 'Transparence sur l’intelligence artificielle']) expect(screen.getByText(s)).toBeTruthy()
  })
  it('identité de l’éditeur jamais inventée : « à renseigner » tant que les champs sont vides ; contacts du cahier des charges', () => {
    render(<Legal />)
    expect(screen.getAllByText(/à renseigner par l’éditeur/).length).toBeGreaterThanOrEqual(6)
    expect(text()).toContain('contact@believe-app.com'); expect(text()).toContain('privacy@believe-app.com')
  })
  it('CGV : prix TTC, reconduction tacite, rétractation de 14 jours et renonciation, résiliation en 3 clics, médiation, aucune donnée bancaire', () => {
    render(<Legal />)
    for (const x of ['7,99 € TTC', '59,99 € TTC', 'se renouvelle tacitement', '14 jours pour vous rétracter', 'L.221-28', 'Résiliation en 3 clics', 'médiateur de la consommation', 'aucune donnée bancaire']) expect(text()).toContain(x)
  })
  it('confidentialité : zéro cookie et aucun identifiant publicitaire, durées de conservation, 8 droits dont CNIL et directives post-mortem', () => {
    render(<Legal />)
    for (const x of ['aucun cookie publicitaire ni de profilage', 'IDFA, AAID', 'sous 24 heures', '10 ans', '12 mois au plus', 'Directives après le décès', 'www.cnil.fr', 'Data Privacy Framework']) expect(text()).toContain(x)
  })
  it('CGU : règles DSA (signaler, bloquer, contestation), licence limitée, 18 ans minimum, clause non médicale', () => {
    render(<Legal />)
    for (const x of ['« Signaler » et « Bloquer »', 'contester la décision', 'licence non exclusive', '18 ans ou plus', 'aucun avis médical']) expect(text()).toContain(x)
  })
  it('affiliation : mention exacte ; publicité contextuelle étiquetée, sans suivi', () => {
    render(<Legal />)
    expect(text()).toContain('En achetant via nos liens, Believe peut percevoir une commission d’affiliation sans aucun surcoût pour vous.')
    expect(text()).toContain('« Sponsorisé » ou « Publicité »')
  })
  it('adresse directe d’une section : seule celle-ci est ouverte', () => {
    render(<Legal sub="cgv" />)
    expect((document.getElementById('cgv') as HTMLDetailsElement).open).toBe(true)
    expect((document.getElementById('cgu') as HTMLDetailsElement).open).toBe(false)
  })
})
