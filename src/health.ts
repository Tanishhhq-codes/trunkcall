import { useEffect, useState } from 'react'

export interface Health { live: boolean; spentToday: number; cap: number; calls: boolean; callsMissing?: number; callsToday: number; callCap: number; lasting?: boolean; personal?: boolean; /** Voices a real call can have. */ voices?: { shop: string[]; person: string[] }; /** Whether visitors can try a call on their own phone. */ try?: 'off' | 'code' | 'listed'; public?: { open: boolean; people: boolean; shops: boolean }; places: 'google' | 'tomtom' | 'osm' }
export function useHealth() {
  const [health, setHealth] = useState<Health>()
  useEffect(() => void fetch('/api/health').then((r) => r.json()).then(setHealth).catch(() => {}), [])
  return health
}
