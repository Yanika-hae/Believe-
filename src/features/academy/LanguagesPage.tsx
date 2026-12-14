// Académie Langues & Vocabulaire : leçons A1 à C2, écoute, shadowing (s'enregistrer et comparer), révisions espacées.
import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Volume2 } from 'lucide-react'
import { today } from '../../lib'
import type { P } from '../../ui'
import { Icon, InfoButton } from '../../components/ui/kit'
import { LionSays } from '../../components/ui/Lion'
import { lionSay } from '../../components/ui/LionMoment'
import { LANG_LESSONS, type LangLesson, type Word } from './content'
import CoachFeedback from '../coach/CoachFeedback'
import { LANGUAGES, LEVELS, addWords, dueWords, lessonsFor, review, speak, type Level } from './languages'
import { syncLessonProgress } from './progress'

/** Shadowing : écouter le modèle, s'enregistrer (10 s au plus), réécouter les deux. L'enregistrement reste en mémoire, jamais envoyé ni conservé. */
function Shadowing({ text, voice, allowed, allow }: { text: string; voice: string; allowed: boolean; allow: () => void }) {
  const [st, setSt] = useState<'idle' | 'rec' | 'done' | 'error'>('idle'), [url, setUrl] = useState<string | null>(null)
  const rec = useRef<MediaRecorder | null>(null), chunks = useRef<Blob[]>([])
  useEffect(() => () => { rec.current?.stream.getTracks().forEach(t => t.stop()); if (url) URL.revokeObjectURL(url) }, [url])
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream); rec.current = r; chunks.current = []
      r.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data) }
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); if (url) URL.revokeObjectURL(url); setUrl(URL.createObjectURL(new Blob(chunks.current, { type: r.mimeType }))); setSt('done') }
      r.start(); setSt('rec'); setTimeout(() => { if (r.state === 'recording') r.stop() }, 10_000)
    } catch { setSt('error') }
  }
  if (!allowed) return <button className="btn alt" onClick={allow}><Icon of={Mic} size={18} /> Autoriser le micro pour le shadowing</button>
  return (
    <div className="shadow">
      <button className="btn alt" onClick={() => speak(text, voice)}><Icon of={Volume2} size={18} /> 1. Écouter</button>
      {st !== 'rec'
        ? <button className="btn alt" onClick={() => void start()}><Icon of={Mic} size={18} /> 2. Répéter</button>
        : <button className="btn" onClick={() => rec.current?.stop()}><Icon of={Square} size={18} /> Arrêter</button>}
      {st === 'done' && url && <span className="row"><span>3. Comparer :</span><audio controls src={url} aria-label="Mon enregistrement" /></span>}
      {st === 'error' && <p className="ko" role="alert">Le micro n’est pas disponible. Vérifiez l’autorisation dans les réglages, puis réessayez.</p>}
    </div>
  )
}

function Review({ words, voice, onAnswer, onClose }: { words: Word[]; voice: string; onAnswer: (w: Word, knew: boolean) => void; onClose: () => void }) {
  const [i, setI] = useState(0), [shown, setShown] = useState(false)
  const w = words[i]
  if (!w) return <div className="card"><p>Révisions terminées pour aujourd’hui. Bravo !</p><button className="btn" onClick={onClose}>Fermer</button></div>
  const next = (knew: boolean) => { onAnswer(w, knew); setShown(false); setI(i + 1) }
  return (
    <section className="card flash" aria-label="Révision">
      <small className="mut">{i + 1} / {words.length}</small>
      <p className="term">{w.term} <button className="ib" aria-label={'Écouter ' + w.term} onClick={() => speak(w.term, voice)}><Icon of={Volume2} size={18} /></button></p>
      {w.phonetic && <p className="mut">{w.phonetic}</p>}
      {shown ? (
        <>
          <p className="trans">{w.translation}</p>
          {w.context_sentence && <p className="mut"><i>{w.context_sentence}</i></p>}
          <div className="row"><button className="btn alt" onClick={() => next(false)}>À revoir</button><button className="btn" onClick={() => next(true)}>Je savais</button></div>
        </>
      ) : <button className="btn" onClick={() => setShown(true)}>Afficher la traduction</button>}
    </section>
  )
}

export default function LanguagesPage({ S, upd, account, ent, paywall }: P) {
  const day = today(), target = S.lang?.target ?? 'en', lang = LANGUAGES.find(l => l.code === target) ?? LANGUAGES[0]
  const [level, setLevel] = useState<Level>('A1'), [open, setOpen] = useState<LangLesson | null>(null), [reviewing, setReviewing] = useState(false)
  const uid = account?.session?.user.id ?? null
  const gated = !!account?.available && !!ent && !!paywall && !ent.isPro && (ent.status === 'ready' || ent.status === 'signed_out')
  const allWords = LANG_LESSONS.filter(l => l.language_code === target).flatMap(l => l.words)
  const due = dueWords(S, allWords, day)
  const finish = (l: LangLesson) => {
    upd(s => { s.lang = { target, done: { ...(s.lang?.done ?? {}), [l.id]: day } }; addWords(s, l.words, day) }, 'Leçon terminée : ses mots rejoignent vos révisions.')
    lionSay('Leçon terminée ! Je garde tes nouveaux mots au chaud pour les révisions.')
    void syncLessonProgress(uid, 'language', l.id, new Date().toISOString(), { language_code: l.language_code, cefr_level: l.cefr_level })
    setOpen(null)
  }
  const openLesson = (l: LangLesson) => (l.is_premium && gated && paywall ? paywall('academy') : setOpen(l))
  return (
    <>
      <div className="ti"><h1>Langues & Vocabulaire</h1>
        <InfoButton topic="Langues & Vocabulaire"><p>Des leçons courtes du niveau A1 au C2. Écoutez, répétez à voix haute (shadowing), puis révisez vos mots au bon moment : un mot bien su revient de plus en plus tard, un mot oublié revient vite. L’enregistrement de votre voix reste sur l’appareil et n’est jamais conservé.</p><p>Offre gratuite : niveau A1 en anglais et en français. Believe Pro : tous les niveaux et toutes les langues.</p></InfoButton>
      </div>
      <LionSays state="focus_academy" size={84}>{due.length ? due.length + (due.length > 1 ? ' mots t’attendent' : ' mot t’attend') + ' pour la révision du jour !' : 'On apprend quelques mots ensemble ?'}</LionSays>
      <div className="chips" role="group" aria-label="J’apprends">
        {LANGUAGES.map(l => <button key={l.code} className="chip" aria-pressed={target === l.code} disabled={!l.ready} onClick={() => upd(s => { s.lang = { target: l.code as 'en' | 'fr', done: s.lang?.done ?? {} } })}>{l.label}{l.ready ? '' : ' · bientôt'}</button>)}
      </div>
      {reviewing
        ? <Review words={due} voice={lang.voice} onAnswer={(w, knew) => upd(s => { review(s, w.id, knew, day) }, undefined, true)} onClose={() => setReviewing(false)} />
        : due.length > 0 && <button className="btn" onClick={() => setReviewing(true)}>Réviser {due.length} mot{due.length > 1 ? 's' : ''}</button>}
      {open ? (
        <section className="card lesson" aria-label={'Leçon : ' + open.title}>
          <span className="chip-cat">{open.cefr_level}</span>
          <h2>{open.title}</h2>
          <p>{open.content_json.intro}</p>
          <ul className="words">
            {open.words.map(w => (
              <li key={w.id}>
                <div><b>{w.term}</b>{w.phonetic && <small className="mut"> {w.phonetic}</small>}<br /><span className="mut">{w.translation}</span>{w.context_sentence && <><br /><i className="mut">{w.context_sentence}</i></>}</div>
                <button className="ib" aria-label={'Écouter ' + w.term} onClick={() => speak(w.context_sentence ?? w.term, lang.voice)}><Icon of={Volume2} size={18} /></button>
              </li>
            ))}
          </ul>
          <h3>Shadowing</h3>
          <CoachFeedback kind="pronunciation" S={S} upd={upd} lang={lang.code as 'en' | 'fr'} target={open.words.map(w => w.context_sentence ?? w.term).join('. ').slice(0, 480)} />
          <Shadowing text={open.words.map(w => w.context_sentence ?? w.term).join('. ')} voice={lang.voice} allowed={S.consents.mic} allow={() => upd(s => { s.consents.mic = true }, 'Accord « Microphone » donné : retirable à tout moment dans la rubrique 5.')} />
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => finish(open)}>Terminer la leçon</button>
            <button className="btn alt" onClick={() => setOpen(null)}>Retour</button>
          </div>
        </section>
      ) : (
        <>
          <div className="chips" role="tablist" aria-label="Niveau">{LEVELS.map(l => <button key={l} role="tab" aria-selected={level === l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>)}</div>
          {lessonsFor(LANG_LESSONS, target, level).length === 0
            ? <p className="mut">Les leçons de niveau {level} arrivent bientôt.</p>
            : <ul className="th">{lessonsFor(LANG_LESSONS, target, level).map(l => (
                <li key={l.id}><button className="hub-it t-ocean" style={{ width: '100%', minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => openLesson(l)}>
                  <span className="hub-tx"><b>{S.lang?.done[l.id] ? '✓ ' : ''}{l.title}</b><small>{l.words.length} mots{l.is_premium ? ' · Believe Pro' : ''}</small></span>
                </button></li>
              ))}</ul>}
        </>
      )}
    </>
  )
}
