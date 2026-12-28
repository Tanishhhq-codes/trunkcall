/** The same "random" numbers every time, so a scene is composed once and stays that way. */
export const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** `read`: its pixels are read back every frame, which is slow from the graphics card, so it is kept in ordinary memory. */
export const sheet = (w: number, h: number, read = false) => {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return [c, c.getContext('2d', { willReadFrequently: read })!] as const
}
/** Out of focus, in every browser: shrink it, then let the smoothing do the work. */
export function soften(src: HTMLCanvasElement | ImageBitmap, by: number) {
  let c = src
  for (let k = by; k > 1; k /= 2) {
    const [s, g] = sheet(c.width / Math.min(2, k), c.height / Math.min(2, k))
    g.imageSmoothingQuality = 'high'
    g.drawImage(c, 0, 0, s.width, s.height)
    c = s
  }
  return c
}
