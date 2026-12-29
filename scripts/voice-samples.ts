/** Records one short moment from a call per voice, so visitors can compare them free. Run again only if the voices change. ENV_FILE may point to another .env. */
import { writeFile } from 'node:fs/promises'
import { VOICES } from '../shared/voices.ts'

const LINES: Record<string, string> = {
  kabir: 'हाँ भैया, नमस्ते। वो Splendor की full servicing करवानी थी। Engine oil मिला के, total कितना लग जाएगा?',
  shubh: 'अच्छा जी, एक बार दोहरा देता हूँ। AC की gas filling, ढाई हज़ार रुपये, और technician कल सुबह ग्यारह बजे आएगा। सही है ना?',
  ratan: 'अरे वाह, stock में है? बढ़िया! अच्छा, वो एक terabyte वाली SSD, warranty के साथ, final price क्या लगेगा?',
  aparna: 'जी नमस्ते। दाँत में दर्द है, उसके लिए पूछना था। Doctor साहब शनिवार शाम को मिल जाएँगे? और पहली visit की fees कितनी है?',
  aarti: 'जी जी, कोई बात नहीं, आप पहले customer देख लीजिए, मैं line पर हूँ। हाँ जी, तो वो एक किलो का chocolate cake, कल शाम तक मिल जाएगा?',
  simran: 'नमस्ते आंटी, मैं राहुल की AI assistant बोल रही हूँ। उन्होंने कहा है कि आज meeting थोड़ी लंबी चलेगी, तो वो नौ बजे तक घर आएँगे। आप उनसे कुछ कहना चाहेंगी?',
}

process.loadEnvFile(process.env.ENV_FILE ?? '.env')
for (const v of VOICES) {
  const text = LINES[v.id]!
  const res = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', headers: { 'Content-Type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY! }, body: JSON.stringify({ text, language_code: 'hi-IN', model: 'bulbul:v4-flash', speaker: v.hi, output_audio_codec: 'mp3', speech_sample_rate: 24000, temperature: 0.7 }) })
  if (!res.ok) throw new Error(`${v.id}: ${res.status} ${await res.text()}`)
  const audio = Buffer.from((await res.json()).audios[0], 'base64')
  await writeFile(`public/voice/meet-${v.id}.mp3`, audio)
  console.log(v.id, audio.length, text)
}
