/** Puts shops in order by price, rating and distance. Same shops in, same order out, whatever order they came in. It imports nothing, so core.ts can use it. */

/** One shop. The caller passes only shops whose answers are ALL confirmed: this file cannot see the answers and does not check. */
export interface Offer {
  id: string
  /** In rupees. A shop whose price is not a finite number above 0 is left out. */
  price: number
  /** The map's stars, 1 to 5. Anything else counts as no rating. */
  rating?: number
  /** How many people rated it. Missing, below 1 or not a real count means the stars are ignored. */
  ratings?: number
  /** Missing, negative or not a finite number means the distance is unknown. */
  km?: number
}
export interface Ranked {
  id: string; price: number
  /** Only when it is known. */
  km?: number
  /** B: the rating after pulling it towards the average, more strongly when few people rated. 1 to 5. */
  b: number
  /** 0 to 1, rounded to 6 decimals. */
  score: number
  /** What each part added to the score, before rounding: at most 0.6, 0.25 and 0.15. */
  parts: { price: number; rating: number; distance: number }
}

export const WEIGHTS = { price: 0.6, rating: 0.25, distance: 0.15 }
/** m: the average counts as much as this many reviews. */
export const PRIOR = 20
/** C when no shop has a rating. Every shop then gets the same B, so this number moves the scores but never decides the order. */
export const NEUTRAL = 4

const reviews = (o: Offer) => (o.rating !== undefined && o.rating >= 1 && o.rating <= 5 && Number.isFinite(o.ratings) ? Math.min(1e9, Math.max(0, Math.floor(o.ratings!))) : 0)
const known = (km?: number) => km !== undefined && Number.isFinite(km) && km >= 0
const up = (a: number | string, b: number | string) => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Best first. score = 0.6 × cheapest/price + 0.25 × B/5 + 0.15 × 1/(1+km), where B = (v×R + 20×C)/(v+20).
 * C is the plain average of the ratings that have reviews. An unknown distance adds 0.
 * Equal scores: lower price, then higher B, then nearer (unknown last), then id.
 *
 * A cheaper shop with no lower B that is no farther always comes first. Every step below keeps "not less" as "not less", even after the
 * computer rounds it, so its score is never lower, and on equal scores its price wins. Keep the steps the same for every shop.
 */
export function rank(offers: Offer[]): Ranked[] {
  const able = offers.filter((o) => Number.isFinite(o.price) && o.price > 0)
  const cheapest = able.reduce((min, o) => Math.min(min, o.price), Infinity)
  // Sorted first, because adding decimals in another order can change the last digit.
  const stars = able.filter((o) => reviews(o) > 0).map((o) => o.rating!).sort((x, y) => x - y)
  const c = stars.length ? Math.min(5, stars.reduce((sum, r) => sum + r, 0) / stars.length) : NEUTRAL
  return able.map((o): Ranked => {
    const v = reviews(o)
    const b = v ? Math.min(5, (v * o.rating! + PRIOR * c) / (v + PRIOR)) : c
    const near = known(o.km) ? 1 / (1 + o.km!) : 0
    const parts = { price: WEIGHTS.price * (cheapest / o.price), rating: WEIGHTS.rating * (b / 5), distance: WEIGHTS.distance * near }
    const score = Math.round((parts.price + parts.rating + parts.distance) * 1e6) / 1e6
    return { id: o.id, price: o.price, ...(known(o.km) && { km: Math.abs(o.km!) /* -0 becomes 0 */ }), b, score, parts }
  }).sort((x, y) => up(y.score, x.score) || up(x.price, y.price) || up(y.b, x.b) || up(x.km ?? Infinity, y.km ?? Infinity) || up(x.id, y.id))
}
