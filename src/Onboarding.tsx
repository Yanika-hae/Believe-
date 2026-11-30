import { useEffect, useState } from 'react'
import { ART9, GOALS } from './lib'
import type { Art9, Goal, State } from './lib'
import { Flash } from './ui'
import type { Msg, Upd } from './ui'
import Logo from './Logo'
import { ProfileForm } from './ProfileForm'
import { AccountCard } from './features/auth/AccountCard'
import { ART9_TEXT, setLocalConsent } from './features/auth/consents'
import type { Account } from './features/auth/useAccount'
import { Lion } from './components/ui/Lion'
import { cleanLionName } from './features/lioness/growth'

const TITLES = ['Bienvenue dans Believe', 'Vos autorisations', 'Votre espace']
const GOAL_LABEL: Record<Goal, string> = { elegance: 'Élégance', discipline: 'Discipline', sport: 'Sport', spiritualite: 'Spiritualité' }

type Perm = 'idle' | 'granted' | 'denied' | 'unavailable'

/** Demande la permission des notifications du système, sans jamais bloquer l'accueil (refus ou absence : on continue). */
async function askNotifications(): Promise<Perm> {
  if (typeof Notification === 'undefined') return 'unavailable'
  try { const r = await Notification.requestPermission(); return r === 'granted' ? 'granted' : 'denied' } catch { return 'denied' }
}

/** Vérifie l'accès à la caméra (le flux est coupé aussitôt : rien n'est filmé ni enregistré). */
async function askCamera(): Promise<Perm> {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
  if (!md?.getUserMedia) return 'unavailable'
  try { const st = await md.getUserMedia({ video: true }); st.getTracks().forEach(t => t.stop()); return 'granted' } catch { return 'denied' }
}

const PERM_TXT: Record<Perm, string> = { idle: 'Autoriser', granted: 'Autorisé', denied: 'Refusé (modifiable dans les réglages)', unavailable: 'Non disponible ici' }

/**
 * Accueil guidé en trois écrans (cahier des charges 6.1) : 1. orientation (objectif, compte facultatif), 2. autorisations et consentements
 * explicites (jamais pré-cochés, tous facultatifs), 3. espace personnalisé (profil facultatif). Rien n'est obligatoire : « Passer pour l'instant »
 * reste proposé à chaque écran. Les choix de consentement sont enregistrés, horodatés, au passage de l'écran 2 ; l'accueil n'est marqué
 * terminé (`onFinish`) qu'à la fin ou au saut.
 */
export default function Onboarding({ S, upd, onFinish, account }: { S: State; upd: Upd; onFinish: () => void; account?: Account }) {
  const [st, setSt] = useState(0), [m, setM] = useState<Msg>(null)
  const [goal, setGoal] = useState<Goal | null>(S.ui.goal ?? null), [lname, setLname] = useState(S.ui.lionName ?? ''), [lerr, setLerr] = useState('')
  const [art9, setArt9] = useState<Record<Art9, boolean>>(() => ({ health_sport: S.art9?.health_sport?.g === true, body_hair: S.art9?.body_hair?.g === true, spiritual_prayers: S.art9?.spiritual_prayers?.g === true }))
  const [notif, setNotif] = useState<Perm>('idle'), [cam, setCam] = useState<Perm>('idle')
  const go = (n: number) => { setM(null); setSt(n) }
  useEffect(() => { document.getElementById('onb-t')?.focus() }, [st]) // le lecteur d'écran annonce le titre de chaque étape
  const skip = <button className="btn alt" onClick={onFinish}>Passer pour l’instant</button>
  const saveGoal = () => {
    const n = lname.trim() ? cleanLionName(lname) : null
    if (lname.trim() && !n) return setLerr('Choisissez un prénom de 1 à 20 lettres.')
    if (goal || n) upd(s => { if (goal) s.ui.goal = goal; if (n) s.ui.lionName = n }, undefined, true)
    go(1)
  }
  const saveConsents = () => {
    upd(s => { const now = new Date(); for (const t of ART9) setLocalConsent(s, t, art9[t], now) }, undefined, true)
    go(2)
  }
  return (
    <div className="onb">
      <div className="oh">
        <Logo size={72} />
        <span className="wm">BELIEVE</span>
        <p className="mut" style={{ margin: '14px 0 4px' }}>Étape {st + 1} sur 3</p>
        <div className="onb-dots" aria-hidden="true">{TITLES.map((t, i) => <i key={t} className={i <= st ? 'on' : ''} />)}</div>
      </div>
      <h1 id="onb-t" tabIndex={-1}>{TITLES[st]}</h1>
      {st === 0 && (
        <>
          <p>Un espace pour avancer chaque jour : discipline, sport, spiritualité et élégance, au même endroit.</p>
          <fieldset className="card">
            <legend>Votre objectif principal (facultatif)</legend>
            <div className="row" role="radiogroup" aria-label="Objectif principal">
              {GOALS.map(g => (
                <button key={g} type="button" role="radio" aria-checked={goal === g} className={'btn' + (goal === g ? '' : ' alt')} onClick={() => setGoal(goal === g ? null : g)}>{GOAL_LABEL[g]}</button>
              ))}
            </div>
          </fieldset>
          <div className="card name-lion">
            <Lion state="idle_welcome" size={86} />
            <div>
              <label htmlFor="lname"><b>Comment veux-tu m’appeler ?</b></label>
              <p className="mut" style={{ margin: '2px 0 6px' }}>Je t’accompagne chaque jour et je grandis avec toi, de Ruth jusqu’à Esther. Sans choix, je m’appelle Grâce.</p>
              <input id="lname" maxLength={20} placeholder="Ex. Ava, Zara, Joy" value={lname} onChange={e => { setLname(e.target.value); setLerr('') }} />
              {lerr && <p className="ko" role="alert">{lerr}</p>}
            </div>
          </div>
          {account && <AccountCard account={account} compact />}
          <p className="mut">Sans compte, tout reste enregistré sur cet appareil. Avec un compte, vos données sont sauvegardées et synchronisées entre vos appareils.</p>
          <div className="row"><button className="btn" onClick={saveGoal}>Commencer</button>{skip}</div>
        </>
      )}
      {st === 1 && (
        <>
          <p>Chaque autorisation est facultative et modifiable à tout moment dans les réglages. Un refus ne bloque rien.</p>
          <div className="card">
            <h2>Autorisations de l’appareil</h2>
            <div className="row"><span>Rappels (3 par jour au plus)</span><button className="btn alt" disabled={notif !== 'idle'} onClick={async () => setNotif(await askNotifications())}>{PERM_TXT[notif]}</button></div>
            <div className="row"><span>Caméra (scanner)</span><button className="btn alt" disabled={cam !== 'idle'} onClick={async () => setCam(await askCamera())}>{PERM_TXT[cam]}</button></div>
            <p className="mut">Le podomètre de votre téléphone est proposé dans l’application mobile. Sur le web, vous pouvez saisir vos pas.</p>
          </div>
          <fieldset className="card">
            <legend>Données sensibles (facultatif)</legend>
            {ART9.map(t => (
              <label key={t} className="chk">
                <input type="checkbox" checked={art9[t]} onChange={e => setArt9(a => ({ ...a, [t]: e.target.checked }))} />
                <span><b>{ART9_TEXT[t].title}</b> — {ART9_TEXT[t].body}</span>
              </label>
            ))}
            <p className="mut">Vous pouvez retirer chaque accord à tout moment, sans perdre l’accès aux autres fonctions.</p>
          </fieldset>
          <div className="row"><button className="btn" onClick={saveConsents}>Continuer</button><button className="btn alt" onClick={() => go(0)}>Retour</button>{skip}</div>
        </>
      )}
      {st === 2 && (
        <>
          <p>{goal ? 'Votre accueil sera organisé autour de votre objectif : ' + GOAL_LABEL[goal] + '. ' : ''}Votre profil adapte les versets et les repères de santé. Il reste modifiable à tout moment.</p>
          <Flash m={m} />
          <ProfileForm S={S} upd={upd} setM={setM} onDone={onFinish} cta="Enregistrer et commencer" />
          <div className="row"><button className="btn alt" onClick={() => go(1)}>Retour</button><button className="btn alt" onClick={onFinish}>Commencer sans profil</button></div>
        </>
      )}
    </div>
  )
}
