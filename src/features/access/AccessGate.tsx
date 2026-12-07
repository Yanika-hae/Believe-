// Écran d'entrée : personne n'accède à Believe sans avoir déclaré 18 ans ou plus et accepté les quatre documents
// (CGU et CGV, confidentialité, usage de l'IA, traitement des données RGPD). Cases jamais pré-cochées.
// Avec ou sans compte : « sans compte », « Google », « Apple » passent tous par cet écran ; « J'ai déjà un compte » reprend un accord existant.
import { useState } from 'react'
import { BottomSheet } from '../../components/ui/kit'
import { Lion } from '../../components/ui/Lion'
import { tr } from '../../i18n/tr'
import { PUBLISHER } from '../../legal'
import Legal from '../../LegalPage'
import type { Account, Provider } from '../auth/useAccount'
import { DOC_IDS, MIN_AGE, ageVerdict, gateOutdated, lockMinor, minorLockLeft, writeGate, type DocId, type GateRecord } from './gate'

const DOC_LABEL: Record<DocId, string> = {
  cgu_cgv: 'J’accepte les conditions d’utilisation et de vente (CGU et CGV).',
  confidentialite: 'J’ai lu la politique de confidentialité.',
  ia: 'J’accepte les règles d’usage de l’intelligence artificielle.',
  rgpd: 'J’accepte que mes données personnelles soient traitées comme indiqué (RGPD).',
}
const DOC_TITLE: Record<DocId, string> = { cgu_cgv: 'Conditions d’utilisation et de vente', confidentialite: 'Politique de confidentialité', ia: 'Usage de l’intelligence artificielle', rgpd: 'Traitement de mes données personnelles' }
const SUB: Record<DocId, string> = { cgu_cgv: 'cgu', confidentialite: 'confidentialite', ia: 'ia', rgpd: 'confidentialite' }

/** Résumé du traitement des données, avant la politique complète. */
function RgpdSummary() {
  return (
    <>
      <h2>{tr('Ce que cela veut dire')}</h2>
      <ul>
        <li>{tr('Believe traite les données que tu saisis (profil, habitudes, notes…) pour faire fonctionner l’application. Sans compte, elles restent sur ton appareil.')}</li>
        <li>{tr('Avec un compte, elles sont aussi sauvegardées dans une base hébergée dans l’Union européenne.')}</li>
        <li>{tr('Tes données de santé et tes prières ne sont enregistrées qu’avec un accord distinct, explicite, jamais pré-coché, que tu peux retirer à tout moment.')}</li>
        <li>{tr('Aucune publicité ciblée, aucun identifiant publicitaire, aucun pistage.')}</li>
        <li>{tr('Tu peux consulter, corriger, exporter et supprimer tes données quand tu veux, dans l’application. Contact : ') + PUBLISHER.privacy + tr(' ; réclamation possible auprès de la CNIL.')}</li>
      </ul>
      <h2>{tr('Politique complète')}</h2>
      <Legal sub="confidentialite" />
    </>
  )
}

export default function AccessGate({ account, checking, onAccepted }: { account: Account; checking: boolean; onAccepted: (r: GateRecord) => void }) {
  const [age, setAge] = useState(''), [checks, setChecks] = useState<Record<DocId, boolean>>({ cgu_cgv: false, confidentialite: false, ia: false, rgpd: false })
  const [sheet, setSheet] = useState<DocId | null>(null), [busy, setBusy] = useState<Provider | null>(null), [err, setErr] = useState('')
  const [minor, setMinor] = useState(() => minorLockLeft() > 0), [declined, setDeclined] = useState(false), [existing, setExisting] = useState(false)
  const outdated = gateOutdated(), session = account.session
  const ready = age.trim() !== '' && DOC_IDS.every(d => checks[d])

  if (minor) {
    const hours = Math.max(1, Math.ceil(minorLockLeft() / 3_600_000))
    return (
      <div className="gate" role="main">
        <Lion state="rest_evening" size={96} />
        <h1>{tr('Believe est réservé aux personnes de 18 ans ou plus')}</h1>
        <p>{tr('Tu ne peux pas utiliser Believe pour le moment. Aucune donnée n’a été enregistrée.')}</p>
        <p className="mut">{tr('Si tu t’es trompée en saisissant ton âge, écris-nous : ') + PUBLISHER.contact + tr('. Nouvel essai possible dans environ ') + hours + ' h.'}</p>
      </div>
    )
  }
  if (declined) {
    return (
      <div className="gate" role="main">
        <Lion state="soft_encouragement" size={96} />
        <h1>{tr('Sans ton accord, Believe ne peut pas s’ouvrir')}</h1>
        <p>{tr('Les quatre documents sont nécessaires pour utiliser l’application. Tu peux changer d’avis à tout moment.')}</p>
        <button className="btn" onClick={() => setDeclined(false)}>{tr('Revenir')}</button>
      </div>
    )
  }

  /** Vérifie l'âge, enregistre l'accord, puis (Google / Apple) lance la connexion. */
  const accept = async (provider: Provider | null) => {
    setErr('')
    const v = ageVerdict(age)
    if (v === 'invalid') return setErr(tr('Indique ton âge : un nombre entier.'))
    if (v === 'minor') { lockMinor(); return setMinor(true) }
    const rec = writeGate(false)
    if (!provider) return onAccepted(rec)
    setBusy(provider)
    const e = await account.signIn(provider)
    if (e) { setBusy(null); setErr(e + ' ' + tr('Tu peux aussi continuer sans compte.')) }
  }
  const existingSignIn = async (p: Provider) => { setErr(''); setBusy(p); const e = await account.signIn(p); if (e) { setBusy(null); setErr(e) } }

  return (
    <div className="gate" role="main">
      <Lion state="idle_welcome" size={96} />
      <h1>{tr('Bienvenue sur Believe')}</h1>
      <p>{tr('Believe est réservé aux personnes de 18 ans ou plus. Avant d’entrer, indique ton âge et accepte les documents ci-dessous.')}</p>
      {outdated && <p className="ok" role="status">{tr('Nos conditions ont été mises à jour : merci de les accepter de nouveau pour continuer.')}</p>}
      {checking && <p className="mut" role="status">{tr('Vérification de ton compte…')}</p>}
      {session && !checking && <p className="mut">{tr('Connectée avec ') + (session.user.email ?? tr('ton compte')) + '. '}<button className="chip" onClick={() => void account.signOut()}>{tr('Se déconnecter')}</button></p>}

      <label className="fld">{tr('Ton âge')}<input inputMode="numeric" autoComplete="off" maxLength={6} value={age} placeholder={String(MIN_AGE)} onChange={e => { setAge(e.target.value); setErr('') }} aria-describedby="age-h" /></label>
      <p id="age-h" className="mut"><small>{tr('Nous ne gardons pas ton âge : seulement le fait que tu es majeure.')}</small></p>

      <fieldset className="card"><legend>{tr('Pour continuer, accepte :')}</legend>
        {DOC_IDS.map(d => (
          <div key={d} className="gate-doc">
            <label className="chk"><input type="checkbox" checked={checks[d]} onChange={e => setChecks({ ...checks, [d]: e.target.checked })} /> {tr(DOC_LABEL[d])}</label>
            <button className="chip" onClick={() => setSheet(d)} aria-label={tr('Lire') + ' : ' + tr(DOC_TITLE[d])}>{tr('Lire')}</button>
          </div>
        ))}
      </fieldset>
      <p className="mut"><small>{tr('Tes accords pour la santé, les prières, la caméra ou les notifications se demandent séparément, au moment où ils servent.')}</small></p>

      {err && <p className="ko" role="alert">{err}</p>}
      <div className="row">
        <button className="btn" disabled={!ready || !!busy} onClick={() => void accept(null)}>{tr('Accepter et continuer')}</button>
        {account.available && !session && <>
          <button className="btn alt" disabled={!ready || !!busy} onClick={() => void accept('google')}>{busy === 'google' ? tr('Ouverture…') : tr('Accepter et continuer avec Google')}</button>
          <button className="btn alt" disabled={!ready || !!busy} onClick={() => void accept('apple')}>{busy === 'apple' ? tr('Ouverture…') : tr('Accepter et continuer avec Apple')}</button>
        </>}
      </div>
      {!ready && <p className="mut"><small>{tr('Les boutons s’activent quand ton âge est saisi et les quatre cases cochées.')}</small></p>}
      <p><button className="chip" onClick={() => setDeclined(true)}>{tr('Je refuse')}</button></p>

      {account.available && !session && (
        <details open={existing} onToggle={e => setExisting((e.target as HTMLDetailsElement).open)}>
          <summary>{tr('J’ai déjà un compte')}</summary>
          <p className="mut">{tr('Connecte-toi : si tu as déjà accepté les conditions actuelles, tu entres directement.')}</p>
          <div className="row">
            <button className="btn alt" disabled={!!busy} onClick={() => void existingSignIn('google')}>{tr('Me connecter avec Google')}</button>
            <button className="btn alt" disabled={!!busy} onClick={() => void existingSignIn('apple')}>{tr('Me connecter avec Apple')}</button>
          </div>
        </details>
      )}

      <BottomSheet open={sheet !== null} onClose={() => setSheet(null)} title={sheet ? tr(DOC_TITLE[sheet]) : ''}>
        {sheet === 'rgpd' ? <RgpdSummary /> : sheet ? <Legal sub={SUB[sheet]} /> : null}
      </BottomSheet>
    </div>
  )
}
