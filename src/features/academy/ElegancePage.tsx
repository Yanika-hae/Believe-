// Académie Élégance & Soins : leçon du jour (la suivante se débloque le lendemain), toutes les leçons avec Believe Pro, profil soin facultatif.
import { useState } from 'react'
import { today } from '../../lib'
import type { P } from '../../ui'
import { InfoButton } from '../../components/ui/kit'
import { LionSays } from '../../components/ui/Lion'
import { lionSay } from '../../components/ui/LionMoment'
import { setLocalConsent, hasLocalConsent, pushConsents } from '../auth/consents'
import { updateCloudProfile } from '../auth/profile'
import { getSupabase } from '../../infra/supabase'
import { CAT_LABEL, ELEGANCE, type Elegance } from './content'
import Suggestions from '../shopping/Suggestions'
import { GOAL, HAIR, SKIN, careTip, completeLesson, lessonOfDay, nextUnlock, type BodyHair } from './elegance'
import { syncLessonProgress } from './progress'

/** Texte de leçon : lignes « • » en liste, « À retenir : » mis en valeur. */
export function LessonText({ text }: { text: string }) {
  const lines = text.split('\n')
  const bullets = lines.filter(l => l.startsWith('• ')), keep = lines.find(l => l.startsWith('À retenir'))
  const intro = lines.filter(l => !l.startsWith('• ') && !l.startsWith('À retenir'))
  return (
    <>
      {intro.map((l, i) => <p key={i}>{l}</p>)}
      {bullets.length > 0 && <ul>{bullets.map((b, i) => <li key={i}>{b.slice(2)}</li>)}</ul>}
      {keep && <p className="keep"><b>{keep.split(':')[0]} :</b>{keep.slice(keep.indexOf(':') + 1)}</p>}
    </>
  )
}

function CareProfile({ S, upd, uid }: Pick<P, 'S' | 'upd'> & { uid: string | null }) {
  const consent = hasLocalConsent(S, 'body_hair')
  const [ok, setOk] = useState(false), [f, setF] = useState<BodyHair>(S.bodyHair ?? { skin: 'normale', hair: 'boucles', goal: 'hydratation' }), [edit, setEdit] = useState(!S.bodyHair)
  const push = async (p: BodyHair | null) => {
    const sb = getSupabase()
    if (!sb || !uid) return
    await pushConsents(sb, uid, { ...S, art9: { ...(S.art9 ?? {}), body_hair: { g: p !== null, at: new Date().toISOString(), v: '1.0' } } })
    if (p) await updateCloudProfile(sb, uid, { body_hair_profile_json: p })
  }
  const save = () => { upd(s => { if (!hasLocalConsent(s, 'body_hair')) setLocalConsent(s, 'body_hair', true); s.bodyHair = f }, 'Profil soin enregistré : vos conseils sont personnalisés.'); setEdit(false); void push(f) }
  const revoke = () => { upd(s => { setLocalConsent(s, 'body_hair', false); delete s.bodyHair }, 'Consentement retiré : votre profil soin est effacé.'); setOk(false); void push(null) }
  const sel = <K extends keyof BodyHair>(k: K, label: string, opts: Record<BodyHair[K], string>) => (
    <label className="fld">{label}<select value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value as BodyHair[K] })}>{(Object.keys(opts) as BodyHair[K][]).map(o => <option key={o} value={o}>{opts[o]}</option>)}</select></label>
  )
  return (
    <section className="card" aria-label="Profil soin">
      <div className="ti"><h2>Mes conseils soin</h2>
        <InfoButton topic="Profil corps et cheveux"><p>Facultatif. Votre type de peau et de cheveux sert seulement à personnaliser les conseils des leçons « Soin ». Il reste sur cet appareil et, si vous avez un compte, dans votre profil. Vous pouvez le retirer à tout moment : il est alors effacé.</p></InfoButton>
      </div>
      {consent && S.bodyHair && !edit ? (
        <>
          <p>Peau {SKIN[S.bodyHair.skin].toLowerCase()}, cheveux {HAIR[S.bodyHair.hair].toLowerCase()}, objectif : {GOAL[S.bodyHair.goal].toLowerCase()}.</p>
          <div className="row"><button className="btn alt" onClick={() => setEdit(true)}>Modifier</button><button className="btn alt" onClick={revoke}>Retirer mon consentement</button></div>
        </>
      ) : (
        <>
          {sel('skin', 'Type de peau', SKIN)}{sel('hair', 'Texture des cheveux', HAIR)}{sel('goal', 'Mon objectif', GOAL)}
          {!consent && <label className="chk"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>J’accepte que Believe enregistre mon profil corps et cheveux pour personnaliser mes conseils de soin.</span></label>}
          <button className="btn" disabled={!consent && !ok} onClick={save}>Enregistrer</button>
        </>
      )}
    </section>
  )
}

export default function ElegancePage({ S, upd, account, ent, paywall }: P) {
  const day = today(), done = S.eleg?.done ?? {}
  const d = lessonOfDay(ELEGANCE, done, day)
  const [open, setOpen] = useState<string | null>(null), [all, setAll] = useState(false)
  const uid = account?.session?.user.id ?? null
  const gated = !!account?.available && !!ent && !!paywall && !ent.isPro && (ent.status === 'ready' || ent.status === 'signed_out')
  const finish = (l: Elegance) => {
    upd(s => { completeLesson(s, l.id, day) }, 'Leçon terminée : la suivante vous attend demain.')
    lionSay('Bravo, une leçon de plus. À demain pour la suite !')
    void syncLessonProgress(uid, 'elegance', l.id, new Date().toISOString(), { next_unlock_at: nextUnlock(day) })
  }
  const tip = careTip(S.bodyHair)
  const show = (l: Elegance) => (
    <article className="card lesson" key={l.id}>
      <span className="chip-cat">{CAT_LABEL[l.category]}</span>
      <h2>{l.title}</h2>
      <LessonText text={l.content} />
      {l.category === 'soin_corps' && tip && <p className="tip">{tip}</p>}
      <Suggestions tags={l.shop_tags} S={S} upd={upd} account={account} />
    </article>
  )
  return (
    <>
      <div className="ti"><h1>Élégance & Soins</h1>
        <InfoButton topic="Élégance & Soins"><p>Chaque jour, une leçon courte : bienséance, art de la table, art vestimentaire, maquillage, soin du corps et des cheveux. Des produits du shop sont suggérés avec certaines leçons : garde-les dans « Ma liste ». Terminez-la, et la suivante se débloque le lendemain. Avec Believe Pro, toutes les leçons sont accessibles à tout moment.</p></InfoButton>
      </div>
      <LionSays state="focus_academy" size={88}>{d.status === 'todo' ? 'Leçon ' + (d.index + 1) + ' sur ' + ELEGANCE.length + ' : prête à apprendre avec moi ?' : d.status === 'done_today' ? 'Leçon du jour terminée ! La suivante t’attend demain.' : 'Tu as terminé toutes les leçons. Quelle élégance !'}</LionSays>
      {d.lesson && show(d.lesson)}
      {d.status === 'todo' && <button className="btn" onClick={() => finish(d.lesson)}>J’ai terminé la leçon</button>}
      {d.status === 'done_today' && <p className="mut">{d.next ? 'Demain : « ' + d.next.title + ' ».' : 'C’était la dernière leçon du parcours.'}</p>}
      <CareProfile S={S} upd={upd} uid={uid} />
      <h2>Toutes les leçons</h2>
      {!all
        ? <button className="btn alt" onClick={() => (gated && paywall ? paywall('academy') : setAll(true))}>Parcourir l’Académie complète</button>
        : (
          <ul className="th">
            {ELEGANCE.map((l, i) => (
              <li key={l.id} style={{ display: 'block' }}>
                <button className="chip" aria-expanded={open === l.id} onClick={() => setOpen(open === l.id ? null : l.id)}>{done[l.id] ? '✓ ' : ''}{i + 1}. {l.title}</button>
                {open === l.id && show(l)}
              </li>
            ))}
          </ul>
        )}
    </>
  )
}
