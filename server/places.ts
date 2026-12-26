/** Local business search: Google Places, else TomTom (free, no card), else OpenStreetMap, which is free but thin on Indian phone numbers. */
import { UserError } from './sarvam.ts'

export interface Places { places: Place[]; around: string; source: 'google' | 'tomtom' | 'osm' }

export interface Place { id: string; name: string; phone: string; address: string; km?: number; map: string; rating?: number; ratings?: number }

const seen = new Map<string, Promise<any[]>>()
let last: Promise<unknown> = Promise.resolve()
/** The public server allows one request a second, so requests take turns and repeats are reused. */
function search(params: Record<string, string>): Promise<any[]> {
  const query = new URLSearchParams({ format: 'jsonv2', ...params }).toString()
  const hit = seen.get(query)
  if (hit) return hit
  const run = last.then(async () => {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${query}`, { headers: { 'User-Agent': 'trunkcall-app/1.0', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(12_000) }).catch(() => undefined)
    if (!res?.ok) throw new UserError('The map service is not answering. Try again in a moment.', 502)
    return res.json() as Promise<any[]>
  })
  last = run.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1000)))
  if (seen.size > 200) seen.clear()
  seen.set(query, run)
  run.catch(() => seen.delete(query))
  return run
}

const rad = (d: number) => (d * Math.PI) / 180
export function distance(a: [number, number], b: [number, number]) {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

async function google(what: string, near: string | [number, number], km: number): Promise<Places> {
  const here = typeof near === 'string' ? undefined : near
  // Distance is measured from you, or from the middle of the area you named. Shops still show if that lookup fails.
  const middle = here ? Promise.resolve(here) : search({ q: String(near), limit: '1' }).then(([p]): [number, number] | undefined => (p ? [Number(p.lat), Number(p.lon)] : undefined), () => undefined)
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY!, 'X-Goog-FieldMask': ['id', 'displayName', 'nationalPhoneNumber', 'rating', 'userRatingCount', 'formattedAddress', 'location', 'googleMapsUri'].map((f) => `places.${f}`).join(',') },
    body: JSON.stringify({ textQuery: here ? what : `${what} in ${near}`, pageSize: 12, regionCode: 'IN', ...(here && { locationBias: { circle: { center: { latitude: here[0], longitude: here[1] }, radius: km * 1000 } } }) }),
    signal: AbortSignal.timeout(12_000),
  }).catch(() => undefined)
  if (!res?.ok) {
    console.error('places', res?.status, (await res?.text())?.slice(0, 200))
    throw new UserError('Google Places did not answer. Try again in a moment.', 502)
  }
  const { places = [] } = (await res.json()) as { places?: any[] }
  const from = await middle
  return {
    source: 'google', around: here ? 'your location' : String(near),
    places: places.map((g) => ({
      id: g.id, name: g.displayName?.text ?? '', phone: g.nationalPhoneNumber ?? '', address: g.formattedAddress ?? '', map: g.googleMapsUri ?? '', rating: g.rating, ratings: g.userRatingCount,
      ...(from && g.location && { km: Math.round(distance(from, [g.location.latitude, g.location.longitude]) * 10) / 10 }),
    })).filter((g) => g.name),
  }
}

/** TomTom POI search. Free tier needs no card, and results carry phone numbers where TomTom has them. */
async function tomtom(what: string, near: string | [number, number], km: number): Promise<Places> {
  let centre: [number, number], around = 'your location'
  if (typeof near === 'string') {
    const [spot] = await search({ q: near, limit: '1' })
    if (!spot) throw new UserError(`I could not find "${near}" on the map.`, 404)
    centre = [Number(spot.lat), Number(spot.lon)]
    around = String(spot.display_name).split(',').slice(0, 2).join(',')
  } else centre = near
  const q = new URLSearchParams({ key: process.env.TOMTOM_API_KEY!, lat: String(centre[0]), lon: String(centre[1]), radius: String(km * 1000), limit: '20', countrySet: 'IN', language: 'en-GB' })
  const res = await fetch(`https://api.tomtom.com/search/2/poiSearch/${encodeURIComponent(what)}.json?${q}`, { signal: AbortSignal.timeout(12_000) }).catch(() => undefined)
  if (!res?.ok) {
    console.error('tomtom', res?.status, (await res?.text())?.slice(0, 200))
    throw new UserError('TomTom search did not answer. Try again in a moment.', 502)
  }
  const { results = [] } = (await res.json()) as { results?: any[] }
  return {
    source: 'tomtom', around,
    places: results.map((r): Place => ({
      id: `tt-${r.id}`, name: String(r.poi?.name ?? ''), phone: String(r.poi?.phone ?? '').replace(/[()]/g, '').trim(),
      address: String(r.address?.freeformAddress ?? ''), km: Math.round((r.dist ?? distance(centre, [r.position.lat, r.position.lon]) * 1000) / 100) / 10,
      map: `https://www.openstreetmap.org/?mlat=${r.position?.lat}&mlon=${r.position?.lon}#map=18/${r.position?.lat}/${r.position?.lon}`,
    })).filter((p) => p.name).sort((a, b) => a.km! - b.km!),
  }
}

/** Google charges past its free searches. After GOOGLE_PER_DAY of them the free maps take over until tomorrow. */
const used = { day: '', n: 0 }
function mayGoogle() {
  const day = new Date().toISOString().slice(0, 10)
  if (used.day !== day) Object.assign(used, { day, n: 0 })
  return used.n++ < Number(process.env.GOOGLE_PER_DAY ?? 200)
}

export async function findPlaces(what: string, near: string | [number, number], km: number): Promise<Places> {
  if (process.env.GOOGLE_MAPS_API_KEY && mayGoogle()) return google(what, near, km)
  if (process.env.TOMTOM_API_KEY) return tomtom(what, near, km)
  let centre: [number, number], around = 'your location'
  if (typeof near === 'string') {
    const [spot] = await search({ q: near, limit: '1' })
    if (!spot) throw new UserError(`I could not find "${near}" on the map.`, 404)
    centre = [Number(spot.lat), Number(spot.lon)]
    around = String(spot.display_name).split(',').slice(0, 2).join(',')
  } else centre = near
  const dLat = km / 111
  const dLon = km / (111 * Math.max(0.1, Math.cos(rad(centre[0]))))
  const found = await search({ q: what, limit: '30', extratags: '1', bounded: '1', viewbox: [centre[1] - dLon, centre[0] + dLat, centre[1] + dLon, centre[0] - dLat].join(',') })
  const places = found.filter((p) => p.name && !['boundary', 'place', 'highway'].includes(p.category)).map((p): Place => {
    const t = p.extratags ?? {}
    return {
      id: `${p.osm_type}${p.osm_id}`, name: p.name,
      phone: String(t.phone ?? t['contact:phone'] ?? t['contact:mobile'] ?? '').split(';')[0]!.trim(),
      address: String(p.display_name).split(', ').slice(1, 4).join(', '),
      km: Math.round(distance(centre, [Number(p.lat), Number(p.lon)]) * 10) / 10,
      map: `https://www.openstreetmap.org/${p.osm_type}/${p.osm_id}`,
    }
  })
  return { places: places.filter((p) => p.km! <= km).sort((a, b) => a.km! - b.km!), around, source: 'osm' }
}
