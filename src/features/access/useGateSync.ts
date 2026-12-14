// Accès : envoi de la preuve d'acceptation au serveur dès qu'un compte est connecté, et reprise sur un appareil neuf
// (un compte qui a déjà accepté la version courante des documents n'a pas à tout réaccepter).
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { LEGAL_VERSION } from '../../legal'
import { getSupabase } from '../../infra/supabase'
import type { Account } from '../auth/useAccount'
import { DOC_IDS, MIN_AGE, markSynced, writeGate, type GateRecord } from './gate'

const Terms = z.object({ version: z.string().nullable(), adult: z.boolean().nullable() }).nullable()

export function useGateSync(account: Account, rec: GateRecord | null, setRec: (r: GateRecord) => void): { checking: boolean } {
  const uid = account.session?.user.id
  const [tick, setTick] = useState(0), [checking, setChecking] = useState(false)
  useEffect(() => { const on = () => setTick(n => n + 1); addEventListener('online', on); return () => removeEventListener('online', on) }, [])

  // 1) accord donné sur l'appareil, compte connecté : la preuve part au serveur (nouvelle tentative au retour du réseau)
  useEffect(() => {
    const sb = getSupabase()
    if (!sb || !uid || !rec || rec.synced) return
    let on = true
    void sb.rpc('accept_terms', { p_version: rec.v, p_age: MIN_AGE, p_docs: [...DOC_IDS] }).then(({ error }) => {
      if (!on || error) return
      const n = markSynced(); if (n) setRec(n)
    })
    return () => { on = false }
  }, [uid, rec?.v, rec?.synced, tick])

  // 2) appareil neuf : le compte a-t-il déjà accepté la version courante ?
  useEffect(() => {
    const sb = getSupabase()
    if (!sb || !uid || rec) { setChecking(false); return }
    let on = true
    setChecking(true)
    void sb.rpc('my_terms').then(({ data, error }) => {
      if (!on) return
      setChecking(false)
      if (error) return
      const t = Terms.safeParse(data)
      if (t.success && t.data && t.data.version === LEGAL_VERSION && t.data.adult) setRec(writeGate(true))
    })
    return () => { on = false }
  }, [uid, !!rec, tick])

  return { checking }
}
