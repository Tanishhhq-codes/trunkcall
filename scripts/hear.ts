/** Records the home page's sample calls with Bulbul, one file each, and writes down when every phrase starts and ends. Run again only if src/hear.ts changes. */
import { mkdir, writeFile } from 'node:fs/promises'
import { phrases, SCENARIOS } from '../src/hear.ts'

process.loadEnvFile('.env')
const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000] } as const
const KBPS = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] } as const

/** Only the sound frames of an MP3, and how long they last. Tags and the length header are dropped, so files can be joined. */
function frames(mp3: Buffer) {
  const out: Buffer[] = []
  let seconds = 0
  let at = mp3.toString('latin1', 0, 3) === 'ID3' ? 10 + ((mp3[6]! << 21) | (mp3[7]! << 14) | (mp3[8]! << 7) | mp3[9]!) : 0
  while (at + 4 <= mp3.length) {
    if (mp3[at] !== 0xff || (mp3[at + 1]! & 0xe0) !== 0xe0) { at++; continue }
    const version = ((mp3[at + 1]! >> 3) & 3) === 3 ? 3 : 2
    const rate = RATES[version][(mp3[at + 2]! >> 2) & 3]!
    const size = Math.floor(((version === 3 ? 144 : 72) * KBPS[version][mp3[at + 2]! >> 4]! * 1000) / rate) + ((mp3[at + 2]! >> 1) & 1)
    const frame = mp3.subarray(at, at + size)
    if (size < 5) { at++; continue }
    if (!/Xing|Info/.test(frame.toString('latin1', 0, 48))) (out.push(frame), (seconds += (version === 3 ? 1152 : 576) / rate))
    at += size
  }
  return { data: Buffer.concat(out), seconds }
}

async function record(text: string, speaker: string) {
  const res = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', headers: { 'Content-Type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY! }, body: JSON.stringify({ text, language_code: 'hi-IN', model: 'bulbul:v4-flash', speaker, output_audio_codec: 'mp3', speech_sample_rate: 24000, temperature: 0.7 }) })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return frames(Buffer.from((await res.json()).audios[0], 'base64'))
}

await mkdir('public/voice', { recursive: true })
const cues: Record<string, [number, number][]> = {}
for (const s of SCENARIOS) {
  const parts: Buffer[] = []
  let at = 0
  cues[s.id] = []
  for (const p of phrases(s)) {
    const clip = await record(p.spoken, p.who === 'rova' ? 'kabir_hi_conversational' : s.voice)
    parts.push(clip.data)
    cues[s.id]!.push([+at.toFixed(3), +(at += clip.seconds).toFixed(3)])
  }
  await writeFile(`public/voice/hear-${s.id}.mp3`, Buffer.concat(parts))
  console.log(s.id, `${at.toFixed(1)} s`, cues[s.id]!.map(([a, b]) => (b - a).toFixed(1)).join(' '))
}
await writeFile('src/hear-cues.ts', `/** Written by scripts/hear.ts. Start and end of each phrase, in seconds. */\nexport const CUES: Record<string, [number, number][]> = ${JSON.stringify(cues)}\n`)
