/** Records the sample call once with Bulbul v4, so visitors hear it free. Run again only if the lines change. */
import { mkdir, writeFile } from 'node:fs/promises'
import { SCRIPTS, SPOKEN } from '../src/script.ts'

process.loadEnvFile('.env')
const VOICE = { rova: 'kabir_hi_conversational', 'Sample Motors': 'tarun_hi_conversational', 'Sample Auto Care': 'amit_hi_conversational' } as Record<string, string>
await mkdir('public/voice', { recursive: true })
for (const [i, [text, spoken]] of Object.entries(SPOKEN).entries()) {
  const [shop, script] = Object.entries(SCRIPTS).find(([, s]) => s.lines.some((l) => l.text === text))!
  const speaker = VOICE[script.lines.find((l) => l.text === text)!.who === 'rova' ? 'rova' : shop]
  const res = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', headers: { 'Content-Type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY! }, body: JSON.stringify({ text: spoken, language_code: 'hi-IN', model: 'bulbul:v4-flash', speaker, output_audio_codec: 'mp3', speech_sample_rate: 24000, temperature: 0.7 }) })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  await writeFile(`public/voice/sample-${i}.mp3`, Buffer.from((await res.json()).audios[0], 'base64'))
  console.log(i, speaker, text.slice(0, 40))
}
