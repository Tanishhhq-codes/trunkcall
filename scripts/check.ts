/** Checks every outside service trunkcall uses, with your real keys. Costs well under ₹1 and never places a phone call. */
import { existsSync } from 'node:fs'
import { NEED } from '../server/calls.ts'

const file = ['.env', '../.env'].find((f) => existsSync(f))
if (file) process.loadEnvFile(file)
const env = (k: string) => process.env[k]?.trim() ?? ''
const key = env('SARVAM_API_KEY')
let failed = 0

async function step(name: string, run: () => Promise<string>) {
  const t = Date.now()
  try {
    console.log(`  ok    ${name}: ${await run()} (${Date.now() - t} ms)`)
  } catch (e) {
    failed++
    console.log(`  FAIL  ${name}: ${(e as Error).message}`)
  }
}
async function sarvam(path: string, init: RequestInit) {
  const res = await fetch(`https://api.sarvam.ai${path}`, { ...init, headers: { 'api-subscription-key': key, ...init.headers }, signal: AbortSignal.timeout(60_000) })
  const body = await res.text()
  if (!res.ok) throw new Error(`${res.status} ${body.slice(0, 200)}`)
  return JSON.parse(body)
}
const json = (b: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })

console.log('\nChecking trunkcall against the real services. No phone call is placed.\n')
if (!key) {
  console.log('  FAIL  SARVAM_API_KEY is not set. Run npm run setup, then add it to .env.\n')
  process.exit(1)
}

await step('Sarvam 105B understands a request', async () => {
  const out = await sarvam('/v2/chat/completions', json({
    model: 'sarvam-105b', temperature: 0, max_tokens: 200, reasoning_effort: null,
    messages: [{ role: 'user', content: 'Extract the item and budget in rupees from: "1TB SSD chahiye, 6000 ke andar, Meerut mein"' }],
    response_format: { type: 'json_schema', json_schema: { name: 'r', strict: true, schema: { type: 'object', properties: { item: { type: 'string' }, budget: { type: 'number' } }, required: ['item', 'budget'], additionalProperties: false } } },
  }))
  const text: string = out.choices?.[0]?.message?.content ?? ''
  const r = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  if (r.budget !== 6000) throw new Error(`expected budget 6000, got ${JSON.stringify(r)}`)
  return `${r.item}, ₹${r.budget}`
})

let audio = ''
await step('Bulbul speaks Hinglish', async () => {
  const out = await sarvam('/text-to-speech', json({ text: 'नमस्ते, bike servicing का total कितना लगेगा?', language_code: 'hi-IN', model: 'bulbul:v4-flash', speaker: 'kabir_hi_conversational', output_audio_codec: 'mp3' }))
  audio = out.audios?.[0] ?? ''
  if (audio.length < 1000) throw new Error('no audio came back')
  return `${Math.round((audio.length * 3) / 4 / 1024)} KB of MP3`
})

await step('Saaras hears it back', async () => {
  if (!audio) throw new Error('skipped, because Bulbul failed')
  const form = new FormData()
  form.set('file', new Blob([Buffer.from(audio, 'base64')], { type: 'audio/mpeg' }), 'voice.mp3')
  form.set('model', 'saaras:v4')
  form.set('mode', 'codemix')
  const t: string = (await sarvam('/speech-to-text', { method: 'POST', body: form })).transcript ?? ''
  if (!/servic|सर्विस/i.test(t)) throw new Error(`heard "${t}"`)
  return `"${t}"`
})

const missing = NEED.filter((k) => !env(k))
if (missing.length) console.log(`  --    Real calls: not set up yet. Missing ${missing.join(', ')}. See AGENT_PROMPT.md.`)
else await step('Voice Agents key and agent ID', async () => {
  const base = `${env('SARVAM_ORG_ID')}/${env('SARVAM_WORKSPACE_ID')}/${env('SARVAM_APP_ID')}`
  const range = new URLSearchParams({ start_datetime: new Date(Date.now() - 86_400_000).toISOString(), end_datetime: new Date().toISOString(), limit: '1' })
  const res = await fetch(`https://apps.sarvam.ai/api/analytics/v1/${base}/attempts?${range}`, { headers: { 'X-API-Key': env('SARVAM_AGENT_KEY') }, signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`)
  return 'the agent answers'
})

if (env('GOOGLE_MAPS_API_KEY')) await step('Google Places finds shops', async () => {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env('GOOGLE_MAPS_API_KEY'), 'X-Goog-FieldMask': 'places.displayName,places.nationalPhoneNumber' }, body: JSON.stringify({ textQuery: 'computer shop in Meerut', pageSize: 5, regionCode: 'IN' }), signal: AbortSignal.timeout(12_000) })
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`)
  const { places = [] } = (await res.json()) as { places?: { nationalPhoneNumber?: string }[] }
  return `${places.length} shops, ${places.filter((p) => p.nationalPhoneNumber).length} with a phone number`
})
else if (env('TOMTOM_API_KEY')) await step('TomTom finds shops', async () => {
  const q = new URLSearchParams({ key: env('TOMTOM_API_KEY'), lat: '28.9845', lon: '77.7064', radius: '8000', limit: '20', countrySet: 'IN' })
  const res = await fetch(`https://api.tomtom.com/search/2/poiSearch/computer%20shop.json?${q}`, { signal: AbortSignal.timeout(12_000) })
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`)
  const { results = [] } = (await res.json()) as { results?: { poi?: { phone?: string } }[] }
  return `${results.length} computer shops in Meerut, ${results.filter((r) => r.poi?.phone).length} with a phone number`
})
else await step('OpenStreetMap finds shops', async () => {
  const res = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&q=Meerut&limit=1', { headers: { 'User-Agent': 'trunkcall-app/1.0' }, signal: AbortSignal.timeout(12_000) })
  if (!res.ok) throw new Error(String(res.status))
  return (await res.json()).length ? 'map search answers (few phone numbers in India; add a Google key for more)' : 'no result'
})

console.log(failed ? `\n${failed} check(s) failed.\n` : '\nEverything trunkcall needs is working.\n')
process.exit(failed ? 1 : 0)
