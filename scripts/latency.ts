/**
 * Times whole practice-call turns with the real services: npm start, then npm run latency [address] [--turns 20].
 * Each turn is: a shop's spoken reply to text, the model reads it, trunkcall's next line to speech. About ₹0.70 a turn. No phone rings.
 * The shop's voice is Bulbul's, not a recording of a person, and real phone calls run inside Sarvam's own agent, so this does not measure them.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { percentile } from '../shared/stats.ts'

const args = process.argv.slice(2), at = args.indexOf('--turns')
const turns = at < 0 ? 20 : Number(args[at + 1])
const url = (args.find((a) => a.startsWith('http')) ?? 'http://localhost:8790').replace(/\/+$/, '')
const post = async (path: string, body: object) => {
  const t = performance.now()
  const res = await fetch(`${url}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) })
  const out: any = await res.json()
  if (!res.ok) throw new Error(`${path}: ${out.error}`)
  return { out, ms: performance.now() - t }
}
const questions = [{ id: 'p', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price would be' }, { id: 't', label: 'Time', kind: 'time', hi: 'kitna time lagega', en: 'how long it takes' }]
const SAID = [
  ['hinglish', (n: number) => `हाँ जी, total ${n} रुपये लगेंगे।`], ['en', (n: number) => `Yes, it will be ${n} rupees in total.`],
  ['hinglish', (n: number) => `${n} final है भाई, दो घंटे में हो जाएगा।`], ['en', (n: number) => `That is ${n} rupees all inclusive, ready in three hours.`],
] as const
const parts: Record<string, number[]> = { 'speech-to-text': [], model: [], 'text-to-speech': [], 'whole turn': [] }
let failed = 0
// One at a time, as in a call. Every line is different, so nothing is answered from memory.
for (let i = 0; i < turns; i++) {
  const [lang, line] = SAID[i % SAID.length]!, item = ['phone repair', 'bike servicing', 'mixer repair', 'watch battery'][i % 4]!
  try {
    const voice = await post('speak', { text: line(700 + i * 50), lang: lang === 'en' ? 'en' : 'hi' })
    const heard = await post('transcribe', { file: { data: voice.out.audio, type: 'audio/mpeg' } })
    const read = await post('read', { what: item, questions, today: '2026-12-26', lines: [{ who: 'rova', text: `${item} ke baare mein poochna tha. Final price kitna hoga?` }, { who: 'shop', text: heard.out.text }] })
    const say = `${read.out.say || (lang === 'en' ? 'All right. Could you tell me how long it takes?' : 'अच्छा जी, कितना time लगेगा?')} ${lang === 'en' ? 'Number' : 'नंबर'} ${i + 1}.`
    const reply = await post('speak', { text: say, lang: lang === 'en' ? 'en' : 'hi' })
    parts['speech-to-text']!.push(heard.ms); parts.model!.push(read.ms); parts['text-to-speech']!.push(reply.ms); parts['whole turn']!.push(heard.ms + read.ms + reply.ms)
    console.log(`turn ${i + 1}: ${[heard, read, reply].map((x) => (x.ms / 1000).toFixed(2)).join(' + ')} s`)
  } catch (e) { failed++; console.log(`turn ${i + 1} failed: ${(e as Error).message}`); if (/limit|share/.test((e as Error).message)) break }
}
const summary = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, { n: v.length, p50: percentile(v, 50), p95: percentile(v, 95) }]))
for (const [k, v] of Object.entries(summary)) console.log(`${k.padEnd(16)} n=${v.n}  p50 ${((v.p50 ?? 0) / 1000).toFixed(2)} s  p95 ${((v.p95 ?? 0) / 1000).toFixed(2)} s`)
mkdirSync('.cache', { recursive: true })
writeFileSync('.cache/latency-last.json', JSON.stringify({ date: new Date().toISOString(), url, turns, failed, summary, parts }, null, 1))
console.log(`${failed} failed. Saved to .cache/latency-last.json`)
process.exitCode = failed ? 1 : 0
