/** The path of a coiled telephone cord that runs from one point to another, sagging by `sag` pixels on the way. */
export function coil(from: [number, number], to: [number, number], sag = 0, radius = 7, pitch = 9) {
  const [x0, y0] = from, [x2, y2] = to
  const [x1, y1] = [(x0 + x2) / 2, (y0 + y2) / 2 + sag * 2]
  const at = (u: number): [number, number] => [(1 - u) ** 2 * x0 + 2 * (1 - u) * u * x1 + u ** 2 * x2, (1 - u) ** 2 * y0 + 2 * (1 - u) * u * y1 + u ** 2 * y2]
  const run = [0]
  let last = from
  for (let i = 1; i <= 80; i++) {
    const p = at(i / 80)
    run.push(run[i - 1]! + Math.hypot(p[0] - last[0], p[1] - last[1]))
    last = p
  }
  const long = run[80]!
  const turns = Math.max(1, Math.round(long / pitch))
  let d = '', i = 1
  for (let n = 0; n <= turns * 12; n++) {
    const s = (n / (turns * 12)) * long
    while (i < 80 && run[i]! < s) i++
    const part = (s - run[i - 1]!) / (run[i]! - run[i - 1]! || 1)
    const u = (i - 1 + part) / 80
    const p = at(u), q = at(Math.min(1, u + 0.01)), o = at(Math.max(0, u - 0.01))
    const len = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1
    const tx = (q[0] - o[0]) / len, ty = (q[1] - o[1]) / len
    // The ends are straight, where the cord meets its plugs.
    const r = radius * Math.min(1, s / 14, (long - s) / 14)
    const a = (n / 12) * 2 * Math.PI
    const across = Math.sin(a) * r, along = (Math.cos(a) - 1) * r * 0.75
    d += `${n ? 'L' : 'M'}${(p[0] - ty * across + tx * along).toFixed(1)} ${(p[1] + tx * across + ty * along).toFixed(1)}`
  }
  return d
}
