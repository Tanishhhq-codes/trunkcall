/** Records one short hello per voice, so visitors can compare them free. Run again only if the voices change. ENV_FILE may point to another .env. */
import { writeFile } from 'node:fs/promises'
import { spokenBy, VOICES } from '../shared/voices.ts'

process.loadEnvFile(process.env.ENV_FILE ?? '.env')
for (const v of VOICES) {
  const text = spokenBy(v, `नमस्ते, मैं ${({ kabir: 'कबीर', shubh: 'शुभ', ratan: 'रतन', aparna: 'अपर्णा', aarti: 'आरती', simran: 'सिमरन' } as Record<string, string>)[v.id]}। मैं आपके लिए दुकान से price पूछ सकता हूँ।`)
  const res = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', headers: { 'Content-Type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY! }, body: JSON.stringify({ text, language_code: 'hi-IN', model: 'bulbul:v4-flash', speaker: v.hi, output_audio_codec: 'mp3', speech_sample_rate: 24000, temperature: 0.7 }) })
  if (!res.ok) throw new Error(`${v.id}: ${res.status} ${await res.text()}`)
  const audio = Buffer.from((await res.json()).audios[0], 'base64')
  await writeFile(`public/voice/meet-${v.id}.mp3`, audio)
  console.log(v.id, audio.length, text)
}
