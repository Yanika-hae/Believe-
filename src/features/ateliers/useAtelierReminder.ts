// Rappel des ateliers choisis : une fois par jour à 18 h, seulement si au moins un atelier est choisi et pas encore pratiqué aujourd’hui.
// Web : tant que Believe est ouvert (notification du système si elle est autorisée). Mobile : notification locale quotidienne au texte neutre.
// Il faut l’accord « notifications » ; le jour du dernier rappel reste sur l’appareil (rien n’est envoyé).
import { useEffect, useRef } from 'react'
import { iso, today } from '../../lib'
import type { State } from '../../lib'
import { notify } from '../../remind'
import { tr } from '../../i18n/tr'

export const ATELIER_HOUR = 18
const KEY = 'believe:atl-ping'
const read = (): string | null => { try { return localStorage.getItem(KEY) } catch { return null } }
const write = (d: string) => { try { localStorage.setItem(KEY, d) } catch { /* sans stockage : le rappel peut se répéter, sans gravité */ } }

/** Ateliers choisis et pas encore pratiqués aujourd’hui. */
export const atelierTodo = (s: Readonly<State>, k = today()): string[] => Object.entries(s.ateliers ?? {}).filter(([, v]) => v.on && !v.days.includes(k)).map(([id]) => id)
/** Vrai à partir de 18 h, tant que rien n’a été rappelé aujourd’hui et qu’il reste un atelier à pratiquer. */
export const atelierDue = (s: Readonly<State>, now: Date, last: string | null): boolean =>
  !!s.consents.notif && now.getHours() >= ATELIER_HOUR && last !== iso(now) && atelierTodo(s, iso(now)).length > 0

export function useAtelierReminder(S: State, locked: boolean): void {
  const sref = useRef(S), lref = useRef(locked)
  sref.current = S; lref.current = locked
  const any = Object.values(S.ateliers ?? {}).some(v => v.on)
  useEffect(() => {
    const run = () => {
      const s = sref.current, now = new Date()
      if (!atelierDue(s, now, read())) return
      const masked = s.discret || lref.current
      void notify('Believe', masked ? tr('Un petit moment pour toi ?') : tr('Ton atelier du jour t’attend : un petit pas aujourd’hui ?'), 'ateliers', '/#/ateliers').then(ok => { if (ok) write(iso(now)) })
    }
    run()
    const id = setInterval(run, 60_000)
    document.addEventListener('visibilitychange', run)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', run) }
  }, [S.consents.notif, any])
  useEffect(() => {
    let off = false
    void import('../../native').then(async n => {
      if (!n.isNative() || off) return
      await n.cancelReminders([9200])
      if (!S.consents.notif || !any) return
      const at = new Date(); at.setHours(ATELIER_HOUR, 0, 0, 0); if (at <= new Date()) at.setDate(at.getDate() + 1)
      await n.scheduleReminder({ id: 9200, title: 'Believe', body: tr('Un petit moment pour toi ?'), at })
    })
    return () => { off = true }
  }, [S.consents.notif, any])
}
