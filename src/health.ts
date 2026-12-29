import { useEffect, useState } from 'react'

/** Sent only to the site admin. */
export interface Usage { spentToday: number; cap: number; callsMissing?: number; callsToday: number; callCap: number; places: 'google' | 'tomtom' | 'osm' }
export interface Health extends Partial<Usage> { live: boolean; calls: boolean; /** The hour calling stops today, in India. */ until?: number; lasting?: boolean; personal?: boolean; /** Voices a real call can have. */ voices?: { shop: string[]; person: string[] }; /** Whether visitors can try a call on their own phone. */ try?: 'off' | 'code' | 'listed'; /** Whether AI apps can connect, and whether they need an invite code. */ mcp?: 'open' | 'invite' | 'off'; public?: { open: boolean; people: boolean; shops: boolean } }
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
