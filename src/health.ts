import { useEffect, useState } from 'react'

export interface Health { live: boolean; spentToday: number; cap: number; calls: boolean; callsMissing?: number; callsToday: number; callCap: number; /** The hour calling stops today, in India. */ until?: number; lasting?: boolean; personal?: boolean; /** Voices a real call can have. */ voices?: { shop: string[]; person: string[] }; /** Whether visitors can try a call on their own phone. */ try?: 'off' | 'code' | 'listed'; public?: { open: boolean; people: boolean; shops: boolean }; places: 'google' | 'tomtom' | 'osm' }
export const getHealth = (): Promise<Health | undefined> => fetch('/api/health').then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)
export function useHealth() {
  const [health, setHealth] = useState<Health>()
  // Asked again on coming back to the tab, since the owner may have opened or closed calling meanwhile.
  useEffect(() => {
    const load = () => void (document.visibilityState === 'visible' && getHealth().then((h) => h && setHealth(h)))
    void getHealth().then((h) => h && setHealth(h))
    document.addEventListener('visibilitychange', load)
    return () => document.removeEventListener('visibilitychange', load)
  }, [])
  return health
}
