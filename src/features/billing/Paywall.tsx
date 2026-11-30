// Paywall contextuel doux (tiroir inférieur) : bénéfices, deux offres, « Restaurer mes achats » toujours présent, mentions légales.
// Jamais bloquant : « Plus tard » ferme sans rien changer. Le paiement se fait chez Stripe (Web) ou la boutique (mobile), jamais dans Believe.
import { useEffect, useRef, useState } from 'react'
import { getSupabase } from '../../infra/supabase'
import { AccountCard } from '../auth/AccountCard'
import type { Account } from '../auth/useAccount'
import { PAYWALL_COPY, PRICES, PRO_BENEFITS, type PaywallContext, type Plan } from './plans'
import { purchaseProvider } from './purchases'
import type { Entitlement } from './useEntitlement'

type Busy = Plan | 'restore' | null

export function Paywall({ context, account, ent, onClose }: { context: PaywallContext; account: Account; ent: Entitlement; onClose: () => void }) {
  const [busy, setBusy] = useState<Busy>(null), [msg, setMsg] = useState<{ e?: true; t: string } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const copy = PAYWALL_COPY[context]
  const uid = account.session?.user.id ?? null

  useEffect(() => {
    ref.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onClose])

  const buy = async (plan: Plan) => {
    setBusy(plan); setMsg(null)
    const p = await purchaseProvider(getSupabase(), uid)
    if (!p) { setBusy(null); setMsg({ e: true, t: 'L’abonnement n’est pas disponible pour le moment.' }); return }
    const r = await p.buy(plan)
    if (r.kind === 'purchased') {
      // L'accès est confirmé par le serveur (webhook de la boutique) : quelques secondes peuvent être nécessaires.
      for (let i = 0; i < 5 && !(await ent.refresh()); i++) await new Promise(res => setTimeout(res, 2000))
      setMsg({ t: 'Merci ! Believe Pro est activé.' })
    } else if (r.kind === 'error') setMsg({ e: true, t: r.message })
    if (r.kind !== 'redirected') setBusy(null)
  }

  const restore = async () => {
    setBusy('restore'); setMsg(null)
    const p = await purchaseProvider(getSupabase(), uid)
    const r = p ? await p.restore() : { kind: 'restored' as const, active: false }
    if (r.kind === 'error') { setBusy(null); setMsg({ e: true, t: r.message }); return }
    const pro = await ent.refresh()
    setBusy(null)
    setMsg(pro || r.active ? { t: 'Vos achats ont été restaurés : Believe Pro est actif.' } : { t: 'Aucun abonnement actif n’a été trouvé pour ce compte.' })
  }

  return (
    <div className="scrim" role="presentation" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="pw-t" tabIndex={-1} ref={ref}>
        <h2 id="pw-t">{copy.title}</h2>
        <p>{copy.line}</p>
        <ul>{PRO_BENEFITS.map(b => <li key={b}>{b}</li>)}</ul>
        {!uid ? (
          <>
            <p className="mut">Connectez-vous pour activer Believe Pro sur tous vos appareils.</p>
            <AccountCard account={account} compact />
          </>
        ) : ent.isPro ? (
          <p role="status">Believe Pro est déjà actif sur votre compte.</p>
        ) : (
          <div className="row">
            {(Object.keys(PRICES) as Plan[]).map(p => (
              <button key={p} className={'btn' + (p === 'yearly' ? '' : ' alt')} disabled={!!busy} onClick={() => void buy(p)}>
                {busy === p ? 'Ouverture…' : PRICES[p].label + ' · ' + PRICES[p].amount}<br /><small>{PRICES[p].note}</small>
              </button>
            ))}
          </div>
        )}
        {msg && <p className={msg.e ? 'err' : 'ok'} role={msg.e ? 'alert' : 'status'}>{msg.t}</p>}
        <div className="row">
          {uid && <button className="btn alt" disabled={!!busy} onClick={() => void restore()}>{busy === 'restore' ? 'Vérification…' : 'Restaurer mes achats'}</button>}
          <button className="btn alt" onClick={onClose}>Plus tard</button>
        </div>
        <p className="mut">Prix TTC. Abonnement renouvelé automatiquement pour la même durée, résiliable à tout moment (portail Stripe sur le Web, réglages de l’App Store ou de Google Play sur mobile). <a href="#/legal">CGV et confidentialité</a>.</p>
      </div>
    </div>
  )
}
