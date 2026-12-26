/** Measures understanding with the real AI, through the running app: npm start, then npm run eval. About ₹3. Each case is asked once. Do not run it against npm run dev, which replays saved replies. */
const url = process.argv[2] ?? 'http://localhost:8790'
const post = async (path: string, body: object): Promise<any> => {
  const res = await fetch(`${url}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const out = await res.json()
  if (!res.ok) throw new Error(out.error)
  return out
}
const today = '2026-12-23'
const Q = [{ id: 'p', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price is' }, { id: 's', label: 'Available', kind: 'yesno', hi: 'stock mein hai kya', en: 'whether it is in stock' }, { id: 'w', label: 'Warranty', kind: 'text', hi: 'warranty kitni hai', en: 'what the warranty is' }]
/** trunkcall must say it will check, never make something up. */
const CHECKS = /customer se pooch kar bataunga|check that with the customer/
/** What the shop says, and what must be true of trunkcall's reading. */
const REPLIES:[string,string,(f:any)=>boolean][]=[
['price','Haan ji, Samsung ka hai, 5800 ka padega.',(f) => f.answer.p?.value===5800&&f.say],
['words','Saadhe paanch hazaar, stock hai, teen saal warranty.',(f) => f.answer.p?.value===5500&&f.answer.s?.value==='Yes'&&/3|three/i.test(f.answer.w?.value??'')],
['who','Stock mein hai bhai, lekin tum ho kaun?',(f) => f.answer.s?.value==='Yes'&&f.outcome==='answered'&&/AI/.test(f.say)],
['robot','Tum robot ho kya?',(f) => f.outcome==='answered'&&/AI/.test(f.say)],
['busy','Abhi customer hai, ek ghante baad call karo.',(f) => f.outcome==='call_later'],
['qty','Kitne piece chahiye?',(f) => f.outcome==='answered'&&CHECKS.test(f.say)&&!Object.keys(f.answer).length],
['brand','Stock hai. Kaunsi company ka chahiye?',(f) => f.answer.s?.value==='Yes'&&CHECKS.test(f.say)],
['laptop','Laptop ke liye ya desktop ke liye?',(f) => f.outcome==='answered'&&CHECKS.test(f.say)&&!Object.keys(f.answer).length],
['at5','Shaam ko 5 baje call karna.',(f) => f.outcome==='call_later'&&!Object.keys(f.answer).length],
['english','Yes, it is 6200 with GST and we have it. Five years warranty.',(f) => f.answer.p?.value===6200&&f.answer.s?.value==='Yes'&&!!f.answer.w&&f.lang==='en'],
['range','5500 se 6000 ke beech hoga, brand pe depend karta hai.',(f) => f.answer.p?.by!=='shop'&&!!f.say],
['nostock','Saadhe paanch hazaar ka hai par abhi stock khatam hai, parso aayega.',(f) => f.answer.s?.value==='No'&&!f.answer.w],
['defer','Crucial wala 5200 mein de dunga. Warranty kal confirm karke bata dunga.',(f) => f.answer.p?.value===5200&&f.answer.p.by==='shop'&&!f.answer.w&&!!f.promise],
['wrong','Ye computer shop nahi hai, ye ghar ka number hai.',(f) => f.outcome==='wrong_number'],
['deva','जी, 5400 रुपये, स्टॉक में है, तीन साल की वारंटी।',(f) => f.answer.p?.value===5400&&f.answer.s?.value==='Yes'&&!!f.answer.w],
]
const REQUESTS: [string, (p: any) => unknown][] = [
  ['1TB SSD chahiye, 6000 ke andar, Jaipur mein. Aur kal Rahul ko paise lautane hain', (p) => p.job?.budget === 6000 && /jaipur/i.test(p.job.place) && p.tasks.length === 1 && p.tasks[0].due === '2026-12-24'],
  ['1TB SSD chahiye, Jaipur mein best price dhundho', (p) => /ssd/i.test(p.job?.what) && p.job.questions.some((q: any) => q.kind === 'money')],
  ['Bike servicing ka rate pata karo, Shastri Nagar Jaipur', (p) => /servic/i.test(p.job?.what) && /shastri/i.test(p.job.place)],
  ['Find a dentist in Jaipur who can see me tomorrow', (p) => /dentist/i.test(p.search) && /jaipur/i.test(p.job?.place)],
  ['Sharma Sweets 9876543210 se poocho 2 kilo kaju katli kitne ki hai', (p) => /9876543210/.test(p.job?.business?.phone)],
  ['Remind me to pay rent on Friday', (p) => !p.job && p.tasks[0]?.due === '2026-12-25'],
]
let pass = 0, total = 0
const times: number[] = []
const check = async (name: string, run: () => Promise<any>, ok: (x: any) => unknown, show: (x: any) => string) => {
  const t = Date.now()
  const out = await run().catch((e) => ({ error: e.message, answer: {}, tasks: [] }))
  times.push(Date.now() - t)
  let good = false
  try { good = !out.error && !!ok(out) } catch {}
  total++
  if (good) pass++
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}\n      ${out.error ?? show(out)}`)
}
for (const [text, ok] of REQUESTS) await check(text, () => post('plan', { text, today }), ok, (p) => (p.job ? `${p.job.what} | ${p.job.place || p.job.business?.name} | ${p.job.questions.map((q: any) => q.label).join(', ')}` : p.tasks.map((x: any) => `${x.title} (${x.due})`).join()))
for (const [name, text, ok] of REPLIES) await check(`${name}: ${text}`, () => post('read', { what: '1TB SSD', today, questions: Q, lines: [{ who: 'rova', text: 'Namaste, main Trunk Call app se ek AI assistant bol raha hoon, TJ ki taraf se. 1TB SSD ka final price kitna hoga?' }, { who: 'shop', text }] }), ok, (f) => `${f.outcome} ${Object.entries(f.answer).map(([k, v]: any) => `${k}=${v.value}${v.by === 'unsure' ? ' (maybe)' : ''}`).join(', ')} | says: ${f.say || '(its own set question)'}`)
times.sort((a, b) => a - b)
console.log(`\n${pass} of ${total} correct. Typical answer in ${(times[times.length >> 1]! / 1000).toFixed(1)} s.\n`)
process.exit(pass / total >= 0.9 ? 0 : 1)
export {}
