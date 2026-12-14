// Retour de la coach sur ta voix : prononciation d'une langue, éloquence, improvisation.
// Un geste : « Retour de ma coach » → on s'enregistre (60 s au plus) → l'extrait part au serveur le temps de l'analyse → conseils concrets
// et un exercice suivant. L'audio n'est jamais conservé. Sans compte ou sans réseau : conseils de secours prêts, sans prétendre avoir écouté.
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { Mic, Square } from 'lucide-react'
import type { P } from '../../ui'
import { Gate } from '../../ui'
import { discardRec, rec, recSupported, startRec, stopRec, useRec } from '../../rec'
import { getSupabase } from '../../infra/supabase'
import { Icon, InfoButton } from '../../components/ui/kit'
import { tr } from '../../i18n/tr'
import i18n from 'i18next'
import { FeedbackModel, FeedbackRequest, MAX_AUDIO_B64, fallbackFeedback, type Kind } from '../../../supabase/functions/_shared/feedback'

const MAX_MS = 60_000
const Res = z.object({ ok: z.boolean(), feedback: FeedbackModel.optional(), code: z.string().optional(), degraded: z.boolean().optional() })

/** Audio → base64 (sans l'en-tête data:). */
export const toBase64 = (b: Blob): Promise<string> => new Promise((res, rej) => {
  const r = new FileReader()
  r.onload = () => res(String(r.result).split(',')[1] ?? '')
  r.onerror = () => rej(new Error('read'))
  r.readAsDataURL(b)
})

function useSignedIn(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const sb = getSupabase(); if (!sb) return
    let alive = true
    void sb.auth.getSession().then(({ data }) => { if (alive) setOn(!!data.session) }, () => undefined)
    const { data } = sb.auth.onAuthStateChange((_e, s) => setOn(!!s))
    return () => { alive = false; data.subscription.unsubscribe() }
  }, [])
  return on
}

export default function CoachFeedback({ kind, S, upd, target, topic, lang }: Pick<P, 'S' | 'upd'> & { kind: Kind; target?: string; topic?: string; lang?: 'en' | 'fr' }) {
  const r = useRec(), signed = useSignedIn(), owner = 'coach-' + kind
  const [busy, setBusy] = useState(false), [fb, setFb] = useState<z.infer<typeof FeedbackModel> | null>(null), [note, setNote] = useState(''), [degraded, setDegraded] = useState(false)
  useEffect(() => () => { if (rec.owner === owner) discardRec() }, [owner])
  const mine = r.owner === owner || r.st === 'idle'
  const locale = i18n.language?.startsWith('en') ? 'en' : 'fr'

  const ask = async () => {
    if (!r.blob) return
    setBusy(true); setNote(''); setFb(null)
    try {
      const sb = getSupabase()
      if (!sb || !signed) { setFb(fallbackFeedback(kind, locale)); setDegraded(true); setNote(tr('Avec un compte, ta coach écoute vraiment ton enregistrement.')); return }
      const data = await toBase64(r.blob)
      if (data.length > MAX_AUDIO_B64) { setNote(tr('Enregistrement trop long : 60 secondes au plus.')); return }
      const body = FeedbackRequest.safeParse({ kind, locale, lang, target, topic, audio: { mime: r.type || 'audio/webm', data } })
      if (!body.success) { setNote(tr('Enregistrement trop court ou illisible : réessaie.')); return }
      const { data: out, error } = await sb.functions.invoke<unknown>('coach-feedback', { body: body.data })
      let res: unknown = out
      if (error && 'context' in error && error.context instanceof Response) { try { res = await error.context.json() } catch { res = null } }
      const p = Res.safeParse(res)
      if (p.success && p.data.code === 'daily_limit') { setFb(fallbackFeedback(kind, locale)); setDegraded(true); setNote(tr('Tu as utilisé tes retours du jour. Believe Pro en offre beaucoup plus.')); return }
      if (p.success && p.data.feedback) { setFb(p.data.feedback); setDegraded(!!p.data.degraded); return }
      setFb(fallbackFeedback(kind, locale)); setDegraded(true)
    } catch { setFb(fallbackFeedback(kind, locale)); setDegraded(true) } finally { setBusy(false); discardRec() }
  }
  const again = () => { setFb(null); setNote(''); discardRec() }

  return (
    <section className="card coach-fb" aria-label={tr('Retour de ma coach')}>
      <div className="ti"><h3>{tr('Retour de ma coach')}</h3>
        <InfoButton topic={tr('Retour de ma coach')}><p>{tr('Enregistre-toi (60 secondes au plus) : ta coach écoute et te donne des conseils précis, puis un exercice à faire tout de suite.')}</p><p>{tr('L’enregistrement est envoyé le temps de l’analyse, puis oublié : il n’est jamais conservé. Aucune note chiffrée, on vise la clarté, pas un accent parfait.')}</p></InfoButton>
      </div>
      <Gate k="ai" S={S} upd={upd} title={tr('Coach')} why={<p>{tr('Pour t’écouter, ta coach envoie ton extrait de voix à un service d’intelligence artificielle, sans le conserver.')}</p>}>
        <Gate k="mic" S={S} upd={upd} title={tr('Microphone')} why={<p>{tr('Le micro n’est utilisé que lorsque tu appuies sur « Enregistrer ».')}</p>}>
          {!recSupported() && r.st === 'idle' ? <p className="ko">{tr('Ce navigateur ne permet pas d’enregistrer du son.')}</p> : !mine ? <p className="mut">{tr('Le micro est déjà utilisé ailleurs.')}</p> : (
            <>
              {r.err && <p className="ko" role="alert">{r.err}</p>}
              <div className="row">
                {r.st === 'rec'
                  ? <button className="btn" onClick={stopRec}><Icon of={Square} size={18} /> {tr('Arrêter')}</button>
                  : <button className="btn alt" disabled={busy || r.st === 'ask'} onClick={() => { setFb(null); setNote(''); void startRec(owner, MAX_MS) }}><Icon of={Mic} size={18} /> {tr('Enregistrer')}</button>}
                {r.st === 'done' && r.blob && <button className="btn" disabled={busy} aria-busy={busy} onClick={() => void ask()}>{busy ? tr('Ta coach t’écoute…') : tr('Obtenir mon retour')}</button>}
              </div>
              {r.st === 'done' && r.url && <audio controls src={r.url} aria-label={tr('Mon enregistrement')} />}
            </>
          )}
          {note && <p className="mut" role="status">{note}</p>}
          {fb && (
            <div className="fb" aria-live="polite">
              {degraded && <p className="mut"><small>{tr('Conseils prêts (ta coach n’a pas pu écouter cette fois).')}</small></p>}
              <p><b>{fb.summary}</b></p>
              {fb.heard && <p className="mut">{tr('J’ai compris :')} « {fb.heard} »</p>}
              <h4>{tr('Ce qui est bien')}</h4><ul>{fb.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
              <h4>{tr('À améliorer')}</h4><ul>{fb.improvements.map((s, i) => <li key={i}><b>{s.point}.</b> {s.tip}</li>)}</ul>
              <h4>{tr('Ton exercice')}</h4><p>{fb.exercise}</p>
              <p className="tip">{fb.encouragement}</p>
              <button className="chip" onClick={again}>{tr('Réessayer')}</button>
            </div>
          )}
        </Gate>
      </Gate>
    </section>
  )
}
