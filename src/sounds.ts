/** The exchange's own noises, made on the spot: no files. They stay silent when sound is off. */
import { current } from './store.ts'
import { onHush } from './voice.ts'

let ctx: AudioContext | undefined
const ready = () => {
  if (current().settings.voice === 'off' || !window.AudioContext) return
  ctx ??= new AudioContext()
  void ctx.resume()
  return ctx
}
/** A short knock: `tone` in hertz, `ms` long. */
function knock(tone: number, ms: number, loud: number, wait = 0) {
  const c = ready()
  if (!c) return
  const at = c.currentTime + wait, o = c.createOscillator(), g = c.createGain()
  o.type = 'triangle'
  o.frequency.setValueAtTime(tone, at)
  o.frequency.exponentialRampToValueAtTime(tone / 3, at + ms / 1000)
  g.gain.setValueAtTime(loud, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000)
  o.connect(g).connect(c.destination)
  o.start(at)
  o.stop(at + ms / 1000)
}
/** The plug going into its socket: two clicks close together. */
export const plugIn = () => (knock(1500, 28, 0.22), knock(420, 60, 0.3, 0.035))
/** The dial running back, one tick for each hole. */
export const ticks = (n: number, from: number, long: number) => { for (let i = 0; i < n; i++) knock(1900, 16, 0.07, from + (i / n) * long) }
export const thump = () => knock(170, 110, 0.35)
/** The Indian ringing tone: 400 Hz, swelling 25 times a second. One "tring-tring". */
export function ring() {
  const c = ready()
  if (!c) return
  const all = c.createGain()
  let end: OscillatorNode | undefined
  all.gain.value = 0.09
  all.connect(c.destination)
  for (const wait of [0, 0.6]) {
    const o: OscillatorNode = c.createOscillator(), swell: OscillatorNode = c.createOscillator(), g = c.createGain(), depth = c.createGain()
    o.frequency.value = 400
    swell.frequency.value = 25
    g.gain.value = depth.gain.value = 0.5
    swell.connect(depth).connect(g.gain)
    o.connect(g).connect(all)
    for (const x of [o, swell]) x.start(c.currentTime + wait), x.stop(c.currentTime + wait + 0.4)
    end = o
  }
  const off = onHush(() => all.disconnect())
  end!.onended = off
}
