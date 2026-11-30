// Scanner : repas, tenue ou code-barres. Caméra avec gestion complète des refus, et toujours une alternative (galerie, saisie manuelle).
// Aucune image n'est conservée : elle est envoyée pour l'analyse puis oubliée. Vocabulaire produit : « Analyse », jamais de mention technique.
import { useEffect, useReducer, useRef, useState } from 'react'
import { Camera, ImageUp, ScanBarcode, Settings2 } from 'lucide-react'
import { today, uid } from '../../lib'
import type { P } from '../../ui'
import { getSupabase } from '../../infra/supabase'
import { Icon, InfoButton } from '../../components/ui/kit'
import { AccountCard } from '../auth/AccountCard'
import { analyzeScan, type ScanOutcome } from '../ai/client'
import { INITIAL, cameraPermission, eventForCameraError, scanReducer, toJpegBase64, validBarcode, type Purpose } from './machine'

type Result = Extract<ScanOutcome, { kind: 'result' }>['result']
const PURPOSES: [Purpose, string][] = [['nutrition', 'Repas'], ['outfit', 'Tenue'], ['barcode', 'Code-barres']]

interface BarcodeDetectorLike { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
type BarcodeDetectorCtor = new (o: { formats: string[] }) => BarcodeDetectorLike

export default function ScannerPage({ upd, account, paywall }: P) {
  const [purpose, setPurpose] = useState<Purpose>('nutrition')
  const [st, send] = useReducer(scanReducer, INITIAL)
  const [shot, setShot] = useState<string | null>(null), [code, setCode] = useState(''), [res, setRes] = useState<Result | null>(null)
  const video = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), file = useRef<HTMLInputElement>(null)
  const signed = !!account?.session

  const stop = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null }
  useEffect(() => () => stop(), [])
  useEffect(() => { void cameraPermission().then(p => { if (p === 'denied') send({ type: 'REFUSED', permanent: true }) }) }, [])

  const start = async () => {
    send({ type: 'REQUEST' })
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
    if (!md?.getUserMedia) { send({ type: 'NO_CAMERA' }); return }
    try {
      const s = await md.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      stream.current = s
      send({ type: 'GRANTED' })
      if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => undefined) }
    } catch (e) {
      send(eventForCameraError(e instanceof Error ? e.name : '', await cameraPermission()))
    }
  }

  // Lecture automatique du code-barres quand le navigateur sait le faire (sinon : saisie manuelle).
  useEffect(() => {
    const BD = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
    if (purpose !== 'barcode' || st.cam !== 'granted' || !BD || !video.current) return
    const det = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'itf'] })
    let alive = true
    const id = setInterval(async () => {
      if (!alive || !video.current) return
      try {
        const r = await det.detect(video.current)
        const v = r.find(x => validBarcode(x.rawValue))?.rawValue
        if (v && alive) { alive = false; clearInterval(id); setCode(v); void analyze({ kind: 'barcode', code: v }) }
      } catch { /* image pas encore prête */ }
    }, 600)
    return () => { alive = false; clearInterval(id) }
  }, [purpose, st.cam])

  const analyze = async (body: { kind: 'barcode'; code: string } | { kind: 'image'; data: string }) => {
    const sb = getSupabase()
    if (!sb || !signed) return
    send({ type: 'ANALYZE' })
    const out = await analyzeScan(sb, body.kind === 'barcode'
      ? { kind: 'barcode', code: body.code, locale: 'fr' }
      : { kind: 'image', purpose: purpose === 'outfit' ? 'outfit' : 'nutrition', image: { mimeType: 'image/jpeg', data: body.data }, locale: 'fr' })
    if (out.kind === 'result') { setRes(out.result); send({ type: 'DONE' }); stop(); return }
    if (out.kind === 'upgrade') { send({ type: 'RESET' }); paywall?.('scanner'); return }
    send({ type: 'FAILED', message: out.kind === 'offline' ? 'Vous semblez hors ligne : l’analyse reprendra une fois la connexion rétablie.' : out.kind === 'not_found' ? 'Produit introuvable : vérifiez le code ou photographiez l’étiquette.' : out.kind === 'refused' ? 'Cette image ne peut pas être analysée. Essayez une autre photo.' : 'L’analyse n’a pas abouti. Réessayez dans un instant.' })
  }

  const capture = async () => {
    if (!video.current) return
    const b64 = await toJpegBase64(video.current)
    if (!b64) return send({ type: 'FAILED', message: 'La photo n’a pas pu être prise. Réessayez ou importez une image.' })
    setShot(b64); send({ type: 'CAPTURED' }); stop()
  }
  const fromGallery = async (f: File | undefined) => {
    if (!f || !/^image\//.test(f.type)) return
    const bmp = await createImageBitmap(f).catch(() => null)
    const b64 = bmp ? await toJpegBase64(bmp) : null
    if (!b64) return send({ type: 'FAILED', message: 'Cette image n’a pas pu être lue. Choisissez une photo JPEG ou PNG.' })
    setShot(b64); send({ type: 'CAPTURED' })
  }
  const addMeal = () => {
    if (!res || res.type !== 'nutrition') return
    const d = res.data
    const sum = (k: 'protein_g' | 'carbs_g' | 'fat_g') => Math.round(d.items.reduce((a, x) => a + x[k], 0))
    upd(s => { s.meals.push({ id: uid('m'), d: today(), n: d.dish.slice(0, 200), kcal: Math.round(d.total_kcal), p: sum('protein_g'), g: sum('carbs_g'), l: sum('fat_g'), src: 'IA' }) }, 'Repas ajouté à votre journal (valeurs estimées).')
  }
  const reset = () => { setRes(null); setShot(null); setCode(''); send({ type: 'RESET' }) }

  return (
    <>
      <div className="ti"><h1>Scanner</h1>
        <InfoButton topic="Scanner"><p>Photographiez un repas pour une estimation nutritionnelle, une tenue pour des conseils d’harmonie, ou un code-barres pour la fiche du produit. Les photos ne sont pas conservées.</p><p>Les valeurs nutritionnelles sont des estimations : elles ne remplacent pas l’avis d’un professionnel de santé.</p></InfoButton>
      </div>
      {!signed && (account?.available ? <AccountCard account={account} /> : <p className="mut">L’analyse est disponible avec un compte Believe.</p>)}
      <div className="chips" role="group" aria-label="Que voulez-vous analyser ?">
        {PURPOSES.map(([p, l]) => <button key={p} className="chip" aria-pressed={purpose === p} onClick={() => { setPurpose(p); reset() }}>{l}</button>)}
      </div>

      {st.phase === 'camera' && (
        <section className="card scan" aria-label="Caméra">
          {st.cam === 'prompt' && (
            <>
              <p>Believe a besoin de la caméra pour {purpose === 'barcode' ? 'lire le code-barres' : purpose === 'outfit' ? 'photographier votre tenue' : 'photographier votre repas'}. Rien n’est filmé ni enregistré en dehors de la photo que vous prenez.</p>
              <button className="btn" onClick={() => void start()}><Icon of={Camera} size={18} /> Activer la caméra</button>
            </>
          )}
          {st.cam === 'requesting' && <p role="status">Autorisation de la caméra demandée…</p>}
          {st.cam === 'denied' && (
            <div role="alert">
              <p>L’accès à la caméra a été refusé. Vous pouvez réessayer, ou utiliser une photo de votre galerie.</p>
              <button className="btn alt" onClick={() => void start()}>Réessayer</button>
            </div>
          )}
          {st.cam === 'permanently_denied' && (
            <div role="alert">
              <p><Icon of={Settings2} size={18} /> La caméra est bloquée pour Believe. Pour l’autoriser :</p>
              <ol>
                <li>Ouvrez les réglages de votre navigateur ou de votre téléphone.</li>
                <li>Dans « Confidentialité » ou « Autorisations du site », choisissez Believe.</li>
                <li>Autorisez la caméra, puis revenez ici.</li>
              </ol>
              <p className="mut">En attendant, importez une photo ou saisissez le code-barres ci-dessous.</p>
            </div>
          )}
          {st.cam === 'unavailable' && <p role="alert">Aucune caméra n’est disponible sur cet appareil. Importez une photo ou saisissez le code-barres.</p>}
          <video ref={video} className="cam" playsInline muted hidden={st.cam !== 'granted'} aria-label="Aperçu de la caméra" />
          {st.cam === 'granted' && purpose !== 'barcode' && <button className="btn" onClick={() => void capture()}><Icon of={Camera} size={18} /> Prendre la photo</button>}
          {st.cam === 'granted' && purpose === 'barcode' && <p className="mut" role="status">Placez le code-barres dans le cadre.</p>}
          <div className="row alt-ways">
            {purpose !== 'barcode' && (
              <>
                <button className="btn alt" onClick={() => file.current?.click()}><Icon of={ImageUp} size={18} /> Importer depuis la galerie</button>
                <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Photo à analyser" onChange={e => { void fromGallery(e.target.files?.[0]); e.target.value = '' }} />
              </>
            )}
            {purpose === 'barcode' && (
              <form className="row" onSubmit={e => { e.preventDefault(); if (validBarcode(code)) void analyze({ kind: 'barcode', code }); else send({ type: 'FAILED', message: 'Ce code-barres ne semble pas valide : vérifiez les chiffres.' }) }}>
                <label htmlFor="ean"><Icon of={ScanBarcode} size={18} /> Saisir le code-barres</label>
                <input id="ean" inputMode="numeric" maxLength={14} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} style={{ width: '11em' }} />
                <button className="btn alt" disabled={!signed}>Analyser</button>
              </form>
            )}
          </div>
        </section>
      )}

      {st.phase === 'captured' && shot && (
        <section className="card scan" aria-label="Photo prise">
          <img src={'data:image/jpeg;base64,' + shot} alt="Photo à analyser" className="cam" />
          <div className="row">
            <button className="btn" disabled={!signed} onClick={() => void analyze({ kind: 'image', data: shot })}>Lancer l’analyse</button>
            <button className="btn alt" onClick={reset}>Reprendre</button>
          </div>
        </section>
      )}
      {st.phase === 'analyzing' && <div className="sk" role="status" aria-label="Analyse en cours" data-testid="skeleton"><i style={{ width: '60%' }} /><i style={{ width: '90%' }} /><i style={{ width: '100%', height: 90 }} /></div>}
      {st.phase === 'failed' && <div className="card" role="alert"><p>{st.error}</p><button className="btn alt" onClick={reset}>Recommencer</button></div>}

      {st.phase === 'result' && res && (
        <section className="card" aria-label="Analyse">
          {res.type === 'nutrition' && (
            <>
              <h2>{res.data.dish}</h2>
              <table className="tbl"><caption className="sr">Estimation par élément</caption>
                <thead><tr><th scope="col">Élément</th><th scope="col">kcal</th><th scope="col">Protéines</th><th scope="col">Glucides</th><th scope="col">Lipides</th></tr></thead>
                <tbody>{res.data.items.map((x, i) => <tr key={i}><td>{x.name}</td><td>{Math.round(x.kcal)}</td><td>{Math.round(x.protein_g)} g</td><td>{Math.round(x.carbs_g)} g</td><td>{Math.round(x.fat_g)} g</td></tr>)}</tbody>
              </table>
              <p><b>Total estimé : {Math.round(res.data.total_kcal)} kcal</b></p>
              {res.data.advice && <p className="mut">{res.data.advice}</p>}
              <button className="btn" onClick={addMeal}>Ajouter à mon journal</button>
            </>
          )}
          {res.type === 'outfit' && (
            <>
              <h2>Analyse de style</h2>
              <p>{res.data.summary}</p>
              {res.data.colors.length > 0 && <p className="mut">Couleurs : {res.data.colors.join(', ')}</p>}
              {res.data.pieces.length > 0 && <ul>{res.data.pieces.map((x, i) => <li key={i}>{x.name}{x.material_guess ? ' — ' + x.material_guess : ''}</li>)}</ul>}
              <h3>Conseils personnalisés</h3>
              <ul>{res.data.advice.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </>
          )}
          {res.type === 'product' && (
            <>
              <h2>{res.data.name}</h2>
              <p className="mut">{res.data.brand ?? ''}{res.data.nutriscore ? ' · Nutri-Score ' + res.data.nutriscore.toUpperCase() : ''}</p>
              <p>Pour 100 g : {[['kcal', res.data.per100g.kcal, ' kcal'], ['protéines', res.data.per100g.protein, ' g'], ['sucres', res.data.per100g.sugars, ' g'], ['lipides', res.data.per100g.fat, ' g'], ['sel', res.data.per100g.salt, ' g']].filter(x => x[1] !== null).map(x => x[0] + ' ' + x[1] + x[2]).join(' · ')}</p>
              <p className="mut"><small>Données Open Food Facts (licence ODbL).</small></p>
            </>
          )}
          <button className="btn alt" onClick={reset}>Nouvelle analyse</button>
        </section>
      )}
    </>
  )
}
