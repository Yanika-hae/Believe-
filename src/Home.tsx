import { useRef, useState } from 'react'
import { curVerse, dayIdx, dayPct, gauge, refSpoken, today, trLabel, vlist } from './lib'
import type { State, Verse } from './lib'
import { quad } from './cal'
import { askAI, errText } from './ai'
import { Dialog, Flash, canSay, say, stopSay } from './ui'
import type { P, Upd } from './ui'
import PrayerWall from './Prayers'
import { LionSays, lionStateFor } from './components/ui/Lion'
import { InfoButton } from './components/ui/kit'
import { STAGES, nextStep, xpFrom } from './features/lioness/growth'
import { homeMoment, line } from './features/lioness/voice'
import { addD, iso, streak } from './lib'
import { StepsCard, TodayHabits } from './features/steps/StepsCards'

/** Anneau de progression (indicateurs du jour), dessiné en CSS. */
function Ring({ p, c, children }: { p: number; c: string; children: React.ReactNode }) {
  return <span className="ring" style={{ '--p': Math.max(0, Math.min(100, p)), '--c': c } as React.CSSProperties}><span>{children}</span></span>
}

/** La lionne en tête de l'accueil : elle parle selon le moment (heure, série, retour, journée calme) et montre sa croissance. */
function LionHero({ S }: { S: State }) {
  const now = new Date(), k = today(), y = iso(addD(now, -1))
  const ids = new Set(S.habits.map(h => h.id))
  const done = (S.checks[k] ?? []).filter(id => ids.has(id)).length
  const past = Object.keys(S.checks).filter(d => d < k && (S.checks[d] ?? []).length).sort()
  const last = past[past.length - 1]
  const daysAway = last ? Math.round((Date.parse(k + 'T12:00:00') - Date.parse(last + 'T12:00:00')) / 864e5) : 0
  const best = Math.max(0, ...S.habits.map(h => streak(S, h.id)))
  const calm = (S.calm ?? []).includes(k)
  const state = lionStateFor({ hour: now.getHours(), done, total: S.habits.length, missedYesterday: past.length > 0 && !(S.checks[y] ?? []).length, calm })
  const moment = homeMoment({ hour: now.getHours(), done, total: S.habits.length, streak: best, calm, daysAway, firstDay: past.length === 0 && done === 0 && S.archives.length === 0 })
  const xp = xpFrom(S), g = nextStep(xp)
  return (
    <>
      <LionSays state={moment === 'streak_risk' ? 'soft_encouragement' : state} size={100} stage={g.stage}>{line(moment, k, { n: best })}</LionSays>
      <div className="grow" aria-label="Croissance de la lionne">
        <div className="ti" style={{ justifyContent: 'space-between' }}>
          <b>{STAGES[g.stage].name}</b>
          <InfoButton topic="Votre lionne grandit">
            <p>Chaque habitude cochée, chaque prière, chaque journée de 10 000 pas, chaque quiz et chaque livre terminé font grandir votre lionne.</p>
            <ol>{STAGES.map((x, i) => <li key={x.name}><b>{x.name}</b> — dès {x.min} points{i === 3 ? ' : elle porte sa couronne.' : ''}</li>)}</ol>
            <p>Vous avez {xp} points.</p>
          </InfoButton>
        </div>
        <div className="meter" role="progressbar" aria-label={g.next === null ? 'Palier maximal atteint' : 'Progression vers ' + STAGES[g.next].name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.pct}><i style={{ width: g.pct + '%' }} /></div>
        <small className="mut">{g.next === null ? 'Votre lionne est reine. Longue vie à la reine !' : 'Encore ' + g.left + ' points avant : ' + STAGES[g.next].name}</small>
      </div>
    </>
  )
}

/** Texte lu à voix haute : le verset, puis sa référence prononcée (« Psaume 46, verset 6 »). */
const readVerse = (v: Verse) => v[1] + ' ' + refSpoken(v[0])
const nextVerse = (s: State) => { const c = s.verse && s.verse.d === today() ? s.verse.i : dayIdx(); s.verse = { d: today(), i: (c + 1) % vlist(s).length } }

/** Encouragement du Compagnon Believe, clairement distingué du texte biblique ; envoie uniquement le verset affiché, sur clic. */
function Encourage({ S, v }: { S: State; v: Verse }) {
  const [txt, setTxt] = useState(''), [busy, setBusy] = useState(false), [er, setEr] = useState(''), ac = useRef<AbortController | null>(null)
  if (!S.consents.ai) return <p className="mut">Pour recevoir un encouragement écrit par le Compagnon Believe, donnez votre accord à l’IA dans la rubrique 3.</p>
  const go = async () => {
    setBusy(true); setEr(''); ac.current = new AbortController()
    try {
      const r = await askAI('spirit', [{ role: 'user', content: 'Écris un court encouragement (trois phrases au plus) inspiré de ce verset : « ' + v[1] + ' » (' + v[0] + '). Ne cite aucun autre verset.' }], '', ac.current.signal)
      setTxt(r.text)
    } catch (e) { setEr((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div style={{ marginTop: 10 }}>
      <button className="btn alt" disabled={busy} onClick={go}>Encouragement du Compagnon Believe</button>
      {busy && <> <span className="mut" role="status">Le Compagnon Believe écrit…</span> <button className="chip" onClick={() => ac.current?.abort()}>Annuler</button></>}
      {er && <p className="ko" role="alert">{errText(er)}</p>}
      {txt && <div className="ai"><span className="tag">Conseil du Compagnon, distinct du texte biblique</span><p>{txt}</p></div>}
    </div>
  )
}

/** Fenêtre du verset du jour, affichée une fois par jour à l’ouverture de l’application. */
export function VerseModal({ S, upd, open, onClose }: { S: State; upd: Upd; open: boolean; onClose: () => void }) {
  const v = curVerse(S), close = () => { stopSay(); onClose() }
  return (
    <Dialog open={open} onClose={close} label="Verset du jour">
      <p className="mut" style={{ margin: 0 }}>Verset du jour</p>
      <p className="q">« {v[1]} »</p>
      <p className="mut">{v[0]}, {trLabel(v)}</p>
      <div className="row">
        <button className="btn" onClick={close}>Continuer</button>
        <button className="btn alt" onClick={() => upd(nextVerse)}>Nouveau verset</button>
        {canSay && <button className="btn alt" onClick={() => say(readVerse(v))}>Écouter</button>}
      </div>
      <Encourage S={S} v={v} />
    </Dialog>
  )
}

export default function Home({ S, upd, m, sub }: P) {
  const p = S.profile, v = curVerse(S), g = gauge(p), kc = S.meals.filter(x => x.d === today()).reduce((a, x) => a + x.kcal, 0)
  return (
    <>
      <h1>{p ? 'Bonjour ' + p.name : 'Bienvenue'}</h1>
      <p className="mut">{p ? 'Prêt' + (p.g === 'F' ? 'e' : '') + ' pour aujourd’hui ?' : 'Renseignez votre profil pour recevoir des versets adaptés.'}</p>
      <LionHero S={S} />
      <Flash m={m} />
      <div className="story" aria-label="Indicateurs du jour">
        <a className="st" href="#/6"><Ring p={dayPct(S, today())} c="var(--r1)"><b>{dayPct(S, today())} %</b></Ring><span className="mut">Habitudes du jour</span></a>
        <div className="st"><Ring p={g ?? 0} c="var(--r2)">{p ? <b className="sens">{p.w}<small>kg</small></b> : <b>—</b>}</Ring><span className="mut">Poids{p ? <> → <span className="sens">{p.t} kg</span></> : ''}</span>{p && g !== null && <small className="sens mut">jauge {g} %</small>}</div>
        <a className="st" href="#/7"><Ring p={Math.min(100, Math.round(((S.steps[today()] ?? 0) / 10000) * 100))} c="var(--r3)"><b>{S.steps[today()] ?? '—'}</b></Ring><span className="mut">Pas du jour</span></a><a className="st" href="#/8"><Ring p={Math.min(100, Math.round(((S.water[today()] ?? 0) / 2000) * 100))} c="var(--r4)"><b className="sens">{kc}<small>kcal</small></b></Ring><span className="mut">Kcal et eau</span><small>{S.water[today()] ?? 0} ml</small></a><a className="st" href="#/9"><Ring p={S.tasks.some(x => !x.done && quad(x) === 1) ? 100 : 0} c="var(--r5)"><b>{S.tasks.filter(x => !x.done && quad(x) === 1).length}</b></Ring><span className="mut">Priorité P1</span></a>
      </div>
      <TodayHabits S={S} upd={upd} />
      <StepsCard S={S} upd={upd} />
      <section className="verse" aria-label="Verset du jour">
        <span className="verse-tag">Verset du jour</span>
        <p className="q">« {v[1]} »</p>
        <p className="mut">{v[0]}, {trLabel(v)}</p>
        <div className="row">
          <button className="btn" onClick={() => upd(nextVerse)}>Nouveau verset</button>
          {canSay && <button className="btn alt" onClick={() => say(readVerse(v))}>Écouter</button>}
          {!p && <a className="btn alt" href="#/1">Renseigner mon profil</a>}
        </div>
        <Encourage S={S} v={v} />
      </section>
      <PrayerWall S={S} upd={upd} focus={sub === 'prieres'} />
    </>
  )
}
