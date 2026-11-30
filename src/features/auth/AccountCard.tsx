// Carte « Compte » : connexion unifiée Google / Apple, état de la synchronisation, déconnexion.
import { useState } from 'react'
import type { Account, Provider } from './useAccount'

function migrationLine(a: Account): string | null {
  const m = a.migration
  if (!m) return null
  switch (m.kind) {
    case 'done': {
      const k = m.result.kept_local
      const kept = k.prayers_not_eligible + k.steps_no_consent + k.health_no_consent + k.tasks_without_date
      return 'Vos données sont synchronisées.' + (kept ? ' Certaines restent uniquement sur cet appareil, selon vos choix de confidentialité.' : '')
    }
    case 'already': return 'Vos données sont synchronisées.'
    case 'offline': return 'Hors ligne : la synchronisation reprendra automatiquement au retour du réseau.'
    case 'locked': return 'Déverrouillez l’application pour synchroniser vos données.'
    case 'error': return 'La synchronisation n’a pas abouti. Vos données restent intactes sur cet appareil ; elle sera retentée.'
  }
}

export function AccountCard({ account, compact }: { account: Account; compact?: boolean }) {
  const [busy, setBusy] = useState<Provider | 'out' | null>(null), [err, setErr] = useState<string | null>(null)
  if (!account.available) return null
  const go = async (p: Provider) => { setBusy(p); setErr(null); const e = await account.signIn(p); if (e) { setErr(e); setBusy(null) } }
  const s = account.session
  return (
    <div className="card" aria-busy={s === undefined}>
      <h2>Compte</h2>
      {s === undefined && <p className="mut">Chargement…</p>}
      {s === null && (
        <>
          {!compact && <p>Connectez-vous pour retrouver vos habitudes sur tous vos appareils. Vos données actuelles sont conservées.</p>}
          <div className="row">
            <button className="btn" disabled={!!busy} onClick={() => void go('google')}>{busy === 'google' ? 'Ouverture…' : 'Continuer avec Google'}</button>
            <button className="btn alt" disabled={!!busy} onClick={() => void go('apple')}>{busy === 'apple' ? 'Ouverture…' : 'Continuer avec Apple'}</button>
          </div>
        </>
      )}
      {s && (
        <>
          <p>Connecté{s.user.email ? ' : ' + s.user.email : ''}.</p>
          {migrationLine(account) && <p className="mut" role="status">{migrationLine(account)}</p>}
          <div className="row">
            <button className="btn alt" disabled={busy === 'out'} onClick={async () => { setBusy('out'); await account.signOut(); setBusy(null) }}>Se déconnecter</button>
          </div>
        </>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  )
}
