// Demandes et nouvelles amies : une bulle éphémère (quelques secondes), puis plus rien : rien ne s'accumule.
// Le premier relevé fixe la situation de départ sans bruit ; ensuite, chaque nouveauté est annoncée une seule fois.
import { useEffect, useRef } from 'react'
import { lionSay } from '../../components/ui/LionMoment'
import { tr } from '../../i18n/tr'
import { getSupabase } from '../../infra/supabase'
import { myFriends } from '../social/api'
import type { Account } from '../auth/useAccount'

export const FRIEND_TOAST_MS = 7000
const POLL_MS = 45_000

export function useFriendToasts(account: Account, enabled: boolean): void {
  const known = useRef<Map<string, string> | null>(null)
  const uid = account.session?.user.id
  useEffect(() => {
    const sb = getSupabase()
    if (!enabled || !sb || !uid) { known.current = null; return }
    let on = true
    const run = async () => {
      if (document.hidden) return
      try {
        const list = await myFriends(sb)
        if (!on) return
        const now = new Map(list.map(f => [f.friendship_id, f.status + (f.incoming ? ':in' : ':out')]))
        const before = known.current; known.current = now
        if (!before) return
        for (const f of list) {
          const was = before.get(f.friendship_id), cur = now.get(f.friendship_id)
          if (f.status === 'accepted' && was !== cur) lionSay(f.name + ' ' + tr('a accepté ton invitation !'), 'love', FRIEND_TOAST_MS)
          else if (f.status === 'pending' && f.incoming && was === undefined) lionSay(f.name + ' ' + tr('souhaite devenir ton amie : ouvre Amis & Stories.'), 'wink', FRIEND_TOAST_MS)
        }
      } catch { /* hors ligne : au prochain relevé */ }
    }
    void run()
    const id = setInterval(() => void run(), POLL_MS)
    document.addEventListener('visibilitychange', run); addEventListener('online', run)
    return () => { on = false; clearInterval(id); document.removeEventListener('visibilitychange', run); removeEventListener('online', run) }
  }, [enabled, uid])
}
