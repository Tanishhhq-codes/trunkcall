/** Checks each language end to end without a person: our line and a shop's reply are translated, spoken by Bulbul, heard by Saaras, translated back and read. It shows the chain works. It does not show that a native speaker would call it natural. Usage: tsx scripts/tongues.ts http://localhost:8790 */
import { TONGUES } from '../shared/tongues.ts'

const url = process.argv[2] ?? 'http://localhost:8790'
const post = async (path: string, body: object): Promise<any> => {
  for (let i = 0; ; i++) {
    const r = await fetch(`${url}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j: any = await r.json()
    if (r.ok) return j
    if (i > 1) throw new Error(`${path} ${r.status} ${j.error}`)
    await new Promise((d) => setTimeout(d, 4000))
  }
}
const questions = [{ id: 'price', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price would be' }, { id: 'stock', label: 'In stock', kind: 'yesno', hi: 'stock mein hai kya', en: 'whether it is in stock' }, { id: 'warranty', label: 'Warranty', kind: 'time', hi: 'warranty kitni hai', en: 'how long the warranty is' }]
const REPLIES: [string, string, (a: any) => boolean][] = [
  ['Could you tell me what the final price would be?', 'The final price is five thousand five hundred rupees.', (a) => a.price?.value === 5500],
  ['Could you tell me whether it is in stock?', 'Yes, it is in stock.', (a) => a.stock?.value === 'Yes'],
  ['Could you tell me how long the warranty is?', 'It has a two year warranty.', (a) => /2|two/i.test(a.warranty?.value ?? '')],
]
for (const t of TONGUES) {
  const got: string[] = []
  let ok = 0
  for (const [ask, reply, right] of REPLIES) {
    try {
      const ours = (await post('translate', { text: ask, to: t.code, voice: 'simran' })).text, theirs = (await post('translate', { text: reply, to: t.code })).text
      const { audio } = await post('speak', { text: theirs, lang: t.code, voice: 'shubh' })
      const heard = (await post('transcribe', { file: { data: audio, type: 'audio/mpeg' } })).text
      const english = (await post('translate', { text: heard, from: t.code })).text
      const read = await post('read', { what: '1TB SSD', currency: 'INR', questions, lines: [{ who: 'rova', text: ask }, { who: 'shop', text: english }] })
      const good = right(read.answer)
      ok += good ? 1 : 0
      got.push(`   ${good ? 'ok  ' : 'MISS'} ${ours} | said: ${theirs} | heard: ${heard} | ${english} | ${JSON.stringify(Object.values(read.answer).map((f: any) => [f.value, f.by, f.p]))}`)
    } catch (e) { got.push(`   ERROR ${(e as Error).message}`) }
  }
  console.log(`${t.name}: ${ok} of ${REPLIES.length}\n${got.join('\n')}`)
}
