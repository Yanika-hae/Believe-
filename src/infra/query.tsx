// TanStack Query + persistance hors ligne (IndexedDB) : les contenus en ligne déjà vus (recettes, articles) restent consultables sans réseau.
// Base IndexedDB dédiée « believe-cache », effacée par « Tout supprimer » (droit à l'oubli) comme les enregistrements audio.
import type { ReactNode } from 'react'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { createStore, del, get, set } from 'idb-keyval'

export const CACHE_DB = 'believe-cache'
const DAY = 24 * 3600 * 1000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5 * 60_000, gcTime: 7 * DAY, retry: 1, refetchOnWindowFocus: false, networkMode: 'offlineFirst' },
    mutations: { networkMode: 'offlineFirst' },
  },
})

const store = typeof indexedDB !== 'undefined' ? createStore(CACHE_DB, 'rq') : null
const persister = store
  ? createAsyncStoragePersister({
      storage: { getItem: k => get<string>(k, store).then(v => v ?? null), setItem: (k, v) => set(k, v, store), removeItem: k => del(k, store) },
      key: 'believe-query-cache',
      throttleTime: 2000,
    })
  : null

export function QueryProvider({ children }: { children: ReactNode }) {
  if (!persister) return <>{children}</>
  // buster : changer cette valeur invalide les caches d'une ancienne structure de données.
  return <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * DAY, buster: 'v1' }}>{children}</PersistQueryClientProvider>
}

/** Efface le cache hors ligne (mémoire + IndexedDB) ; renvoie true si la base n'existe plus. */
export async function wipeQueryCache(): Promise<boolean> {
  queryClient.clear()
  if (typeof indexedDB === 'undefined') return true
  return new Promise<boolean>(res => {
    try {
      const r = indexedDB.deleteDatabase(CACHE_DB), t = setTimeout(() => res(false), 4000)
      r.onsuccess = () => { clearTimeout(t); res(true) }
      r.onerror = () => { clearTimeout(t); res(false) }
      r.onblocked = () => { /* attend la fermeture des connexions ; le délai tranche */ }
    } catch { res(false) }
  })
}
