// Trois rappels quotidiens des habitudes (08 h, 13 h, 20 h), sur l'appareil.
// Web : tant que Believe est ouvert (premier plan : bandeau ; arrière-plan : notification du système). Mobile (lot 5) : notifications locales planifiées.
import { useEffect, useRef, useState } from 'react'
import { today } from '../../lib'
import type { State } from '../../lib'
import type { Upd } from '../../ui'
import { notify } from '../../remind'
import { NUDGE_HOURS, dueNudge, isCalm, type Nudge } from './habits'

// Une vérification par minute suffit pour des créneaux horaires (et reste distincte du contrôle des rappels de tâches, toutes les 30 s).
const CHECK_MS = 60_000

export function useHabitNudges(S: State, upd: Upd, locked: boolean): { nudge: Nudge | null; dismiss: () => void } {
  const [shown, setShown] = useState<Nudge | null>(null)
  const sref = useRef(S), lref = useRef(locked), uref = useRef(upd)
  sref.current = S; lref.current = locked; uref.current = upd
  useEffect(() => {
    const run = () => {
      const s = sref.current
      if (!s.consents.notif || !s.nudge?.on) return
      const k = today(), ids = new Set(s.habits.map(h => h.id))
      const n = dueNudge(new Date(), s.nudge, { calm: isCalm(s, k), done: (s.checks[k] ?? []).filter(id => ids.has(id)).length, total: s.habits.length })
      if (!n) return
      const mark = () => uref.current(st => { st.nudge = { on: st.nudge?.on ?? true, last: n.slot } }, undefined, true)
      if (document.visibilityState === 'visible' && !lref.current) { setShown(n); mark(); return }
      // Sous le PIN ou en mode discret, le texte reste neutre.
      const masked = s.discret || lref.current
      void notify(masked ? 'Believe' : n.title, masked ? 'Un petit moment pour vos habitudes ?' : n.body, 'habits-' + n.slot, '/#/6').then(ok => { if (ok) mark() })
    }
    run()
    const id = setInterval(run, CHECK_MS)
    document.addEventListener('visibilitychange', run)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', run) }
  }, [S.consents.notif, S.nudge?.on, S.discret, locked])
  // Application mobile : les rappels de la journée sont aussi programmés en notifications locales (même si l'application est fermée),
  // avec un texte neutre ; ils sont annulés dès que le réglage est coupé.
  useEffect(() => {
    let off = false
    void import('../../native').then(async n => {
      if (!n.isNative() || off) return
      const ids = NUDGE_HOURS.map((_, i) => 9100 + i)
      await n.cancelReminders(ids)
      if (!S.consents.notif || !S.nudge?.on) return
      const now = new Date()
      for (const [i, h] of NUDGE_HOURS.entries()) {
        const at = new Date(now); at.setHours(h, 0, 0, 0); if (at <= now) at.setDate(at.getDate() + 1)
        await n.scheduleReminder({ id: ids[i], title: 'Believe', body: 'Un petit moment pour tes habitudes ?', at })
      }
    })
    return () => { off = true }
  }, [S.consents.notif, S.nudge?.on])
  return { nudge: S.consents.notif && S.nudge?.on ? shown : null, dismiss: () => setShown(null) }
}
