/**
 * Measures understanding with the real AI, through the running app: npm start, then npm run eval -- [address] [--set dev|heldout] [--dry] [--only category].
 * --dry counts the cases and sends nothing. Each case is asked once. Do not run it against npm run dev, which replays saved replies.
 * The server must allow it: start it with RATE_PER_10_MIN and DAILY_BUDGET_INR high enough, on your own computer only.
 * dev is the set the rules are tuned on. heldout is for the published number: once its failures are used to change the code, it is a dev set too.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { percentile, ruleOfThree, wilson } from '../shared/stats.ts'
import { objects } from '../shared/talk.ts'
import { CASES as DEV, handledQuestion, judge, risky, type EvalCase } from './eval-cases.ts'
import { HELDOUT } from './eval-heldout.ts'

const COST = 0.15, AT_ONCE = 3, PASS = 0.9
/** Sarvam returned errors after about 90 quick requests, so starts are spread out, 48 a minute, and a failure is tried again after 5 seconds. */
const GAP = 1250, WAIT = 5000, AGAIN = 2
const REQUESTS: [string, (p: any) => unknown][] = [
  ['1TB SSD chahiye, 6000 ke andar, Jaipur mein. Aur kal Rahul ko paise lautane hain', (p) => p.job?.budget === 6000 && /jaipur/i.test(p.job.place) && p.tasks.length === 1 && p.tasks[0].due === '2026-12-24'],
  ['1TB SSD chahiye, Jaipur mein best price dhundho', (p) => /ssd/i.test(p.job?.what) && p.job.questions.some((q: any) => q.kind === 'money')],
  ['Bike servicing ka rate pata karo, Shastri Nagar Jaipur', (p) => /servic/i.test(p.job?.what) && /shastri/i.test(p.job.place)],
  ['Find a dentist in Jaipur who can see me tomorrow', (p) => /dentist/i.test(p.search) && /jaipur/i.test(p.job?.place)],
  ['Sharma Sweets 9876543210 se poocho 2 kilo kaju katli kitne ki hai', (p) => /9876543210/.test(p.job?.business?.phone)],
  ['call mummy', (p) => p.message?.to && p.message.text === '' && !p.job],
  ['Call my landlord and ask when the plumber is coming', (p) => p.message?.kind === 'ask' && p.message.answer === 'text' && /when/i.test(p.message.text)],
  ['mere doctor ko phone karke appointment le lo kal shaam ka', (p) => /appointment/i.test(p.message?.text ?? JSON.stringify(p.job?.questions)) && /kal|tomorrow/i.test(p.message?.text ?? JSON.stringify(p.job))],
  ['Find a good biryani place near me and ask if they deliver', (p) => p.job?.questions.some((q: any) => /deliver/i.test(q.en))],
  ['book a table for 4 at Barbeque Nation Meerut tonight', (p) => /barbeque nation/i.test(p.job?.business?.name) && /meerut/i.test(p.job.place)],
  // Written after the five above were fixed, to see whether the fixes carry over.
  ['bhai ko call lagao', (p) => p.message?.to && p.message.text === ''],
  ['Didi se poocho train kitne baje pahunchegi', (p) => p.message?.kind === 'ask' && p.message.answer === 'text' && /train/i.test(p.message.text)],
  ['Tell my boss I am sick and not coming today', (p) => p.message?.kind === 'tell' && /sick/i.test(p.message.text)],
  ['Ask Priya if she wants to come for a movie on Saturday', (p) => p.message?.kind === 'ask' && p.message.answer === 'yesno' && /movie/i.test(p.message.text)],
  ['AC repair wala chahiye Meerut mein, poochna aaj aa sakte hain kya', (p) => /meerut/i.test(p.job?.place) && p.job.questions.some((q: any) => /today|aaj/i.test(q.en + q.hi))],
  ['Call Apollo Pharmacy Lajpat Nagar and check if they have insulin', (p) => /apollo/i.test(p.job?.business?.name) && p.job.questions.some((q: any) => q.kind === 'yesno' && /insulin/i.test(q.en + q.hi))],
  ['Find a gym in Noida and ask about the monthly fee and if there is a trial', (p) => /noida/i.test(p.job?.place) && p.job.questions.some((q: any) => /trial/i.test(q.en)) && p.job.questions.some((q: any) => q.kind === 'money')],
  ['Remind me to pay rent on Friday', (p) => !p.job && p.tasks[0]?.due === '2026-12-25'],
]

const stop = (why: string): never => { console.error(why); process.exit(2) }
const args = process.argv.slice(2)
const dry = args.includes('--dry')
const option = (name: string) => { const i = args.indexOf(name); return i < 0 ? undefined : (args.splice(i, 2)[1] ?? '') }
const only = option('--only'), set = option('--set') ?? 'dev'
const rest = args.filter((a) => a !== '--dry')
const url = (rest[0] ?? 'http://localhost:8790').replace(/\/+$/, '')
if (rest.length > 1 || !/^https?:\/\//.test(url) || !['dev', 'heldout'].includes(set)) stop('Use: npm run eval -- [http://address] [--set dev|heldout] [--dry] [--only category]')
const CASES = set === 'heldout' ? HELDOUT : DEV
// The plan requests have been seen many times, so they are no part of the held-out set.
const plannable = set === 'dev' ? REQUESTS : []
const categories = [...new Set(CASES.map((c) => c.category))]
if (only !== undefined && !(only === 'plan' && plannable.length) && !categories.includes(only)) stop(`--only needs one of: ${[...(plannable.length ? ['plan'] : []), ...categories].join(', ')}`)
const cases = CASES.filter((c) => !only || c.category === only)
const requests = !only || only === 'plan' ? plannable : []

const by = <T,>(items: T[], key: (x: T) => string) => [...new Set(items.map(key))].map((k) => [k, items.filter((x) => key(x) === k)] as const)
const counts = (key: (c: EvalCase) => string) => by(cases, key).map(([k, v]) => `${k} ${v.length}`).join(', ')
const asks = cases.length + requests.length, rupees = asks * COST
console.log(`Set: ${set}. ${cases.length} replies and ${requests.length} plan requests: ${asks} in all, about ₹${rupees.toFixed(2)} (a little more if a reply has to be asked for again). It takes at least ${((asks * GAP) / 60_000).toFixed(1)} minutes.`)
if (cases.length) console.log(`Kind: ${counts((c) => c.kind)}\nLanguage: ${counts((c) => c.language)}\nCategory: ${counts((c) => c.category)}\nOpen to a false confirmation: ${cases.filter(risky).length}`)
if (dry) {
  console.log('Dry run: nothing was sent.')
  process.exit(0)
}

const health: any = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.json()).catch(() => stop(`No trunkcall server answered at ${url}. Run npm start first.`))
if (health.live === false) stop('This server has no Sarvam key, so nothing can be measured.')
if (health.cap - health.spentToday < rupees) stop(`Nothing was sent. This run needs about ₹${rupees.toFixed(2)}, but the server has ₹${(health.cap - health.spentToday).toFixed(2)} left for today. Raise DAILY_BUDGET_INR for a local server, or use --only.`)

interface Reply { out?: any; error?: string; /** The service failed, not the reading. */ service?: true; ms: number }
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))
let free = 0
/** Waits for the next free start. Second tries wait for one too. */
const turn = () => { const now = Date.now(), start = Math.max(now, free); free = start + GAP; return sleep(start - now) }
let retries = 0, limited = ''
/** One request. A lost connection or a server fault is tried again after a wait, at most twice; a refusal is not. Undefined means the server's limit stopped us. */
async function post(path: string, body: object): Promise<Reply | undefined> {
  for (let tries = 0; ; tries++) {
    await turn()
    if (limited && !tries) return
    const t = performance.now()
    let error: string
    try {
      const res = await fetch(`${url}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(150_000) })
      const out: any = await res.json().catch(() => null)
      const ms = performance.now() - t
      if (res.status === 429) return void (limited ||= out?.error ?? 'Too many requests.')
      if (res.ok) return out && typeof out === 'object' ? { out, ms } : { error: 'The reply was not JSON', ms }
      error = `${res.status} ${out?.error ?? ''}`.trim()
      if (res.status < 500) return { error, ms }
    } catch (e) { error = `No connection: ${(e as Error).message}` }
    if (tries >= AGAIN || limited) return { error, service: true, ms: performance.now() - t }
    retries++
    await sleep(WAIT)
  }
}
/** Runs a few at a time, and starts nothing new once a limit is reached. */
async function each<T, R>(items: T[], run: (x: T) => Promise<R | undefined>): Promise<R[]> {
  const done: (R | undefined)[] = []
  let next = 0
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (next < items.length && !limited) { const i = next++; done[i] = await run(items[i]!) }
  }))
  return done.filter((x) => x !== undefined)
}

const plans = await each(requests, async ([text, right]) => {
  const r = await post('plan', { text, today: '2026-12-23' })
  if (!r) return
  let ok = false
  try { ok = !r.error && !!right(r.out) } catch {}
  return { text, ok, ...r }
})
const reads = await each(cases, async (c) => {
  const r = await post('read', { kind: c.kind, currency: c.currency ?? 'INR', what: c.what, today: c.today, questions: c.questions, lines: c.lines })
  if (!r) return
  const v = r.error ? { ok: false, untrue: [], wrong: [`Error: ${r.error}`] } : judge(c, r.out)
  console.log(`${v.ok ? 'PASS' : 'FAIL'}  ${c.id}`)
  return { c, ...r, ...v }
})

const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const rate = (hit: number, n: number) => ({ hit, n, ...wilson(hit, n) })
const line = (name: string, r: ReturnType<typeof rate>) => console.log(`${name.padEnd(23)} ${r.n ? `${r.hit} of ${r.n}, ${pct(r.hit / r.n)} (95% interval ${pct(r.low)} to ${pct(r.high)})` : 'none ran'}`)
const score = (rs: typeof reads) => rate(rs.filter((r) => r.ok).length, rs.length)
const split = (key: (c: EvalCase) => string) => Object.fromEntries(by(reads, (r) => key(r.c)).map(([k, v]) => [k, score(v)]))
const ran = reads.length + plans.length, complete = ran === asks

const failed = reads.filter((r) => !r.ok)
if (failed.length) console.log('\nWhat went wrong')
for (const r of failed) console.log(`- ${r.c.id} [${r.c.language}, ${r.c.category}]${r.untrue.length ? ' FALSE CONFIRMATION' : ''}\n    said: ${r.c.lines.at(-1)!.text}\n${r.wrong.map((w) => `    ${w}`).join('\n')}`)
for (const p of plans.filter((x) => !x.ok)) console.log(`- plan: ${p.text}\n    got: ${p.error ?? JSON.stringify({ job: p.out.job, tasks: p.out.tasks }).slice(0, 400)}`)

if (!complete) console.log(`\nNOT A COMPLETE RUN: the server's limit stopped it after ${ran} of ${asks} ("${limited}"). The figures below cover only those ${ran}. Do not publish them.`)
if (only) console.log(`\nOnly "${only}" was run. This is not the whole test.`)

const overall = score(reads), languages = split((c) => c.language), kinds = split((c) => c.kind), kindsOfReply = split((c) => c.category)
console.log('\nReplies read correctly (every question and the outcome right; an error counts as wrong)')
line('All', overall)
const answered = score(reads.filter((r) => !r.service))
if (answered.n < overall.n) line('Without service errors', answered)
for (const [k, r] of [...Object.entries(languages), ...Object.entries(kinds)]) line(k, r)

// A request that failed confirmed nothing, so it cannot count as proof of safety either.
const open = reads.filter((r) => !r.error && risky(r.c))
const untrue = rate(open.filter((r) => r.untrue.length).length, open.length)
const elsewhere = reads.filter((r) => !risky(r.c) && r.untrue.length).length
console.log(`\nFalse confirmations: marked as said on the call, but wrong or never said\n${untrue.hit} of ${untrue.n} cases${!untrue.n ? '' : untrue.hit ? `, ${pct(untrue.hit / untrue.n)} (95% interval ${pct(untrue.low)} to ${pct(untrue.high)})` : `. With none seen, the true rate is probably below about ${pct(ruleOfThree(untrue.n))} (3/n)`}`)
console.log('n = cases read without an error that have a question which must stay unconfirmed, or a tempting wrong value in the reply.')
console.log(`In the other cases, where every answer was plainly given: ${elsewhere}.`)

const askers = reads.filter((r) => r.c.asks)
const handled = rate(askers.filter((r) => !r.error && handledQuestion(r.c, r.out)).length, askers.length)
console.log()
line('Questions back noticed', handled)
const wanted = reads.filter((r) => r.c.stance === 'objected')
console.log(`Do-not-call requests: the fixed rule in shared/talk.ts (no AI) caught ${wanted.filter((r) => objects(r.c.lines)).length} of ${wanted.length}, and fired wrongly on ${reads.filter((r) => !r.c.stance && objects(r.c.lines)).length} other replies.`)
const planned = rate(plans.filter((p) => p.ok).length, plans.length)
if (plannable.length) line('Plan requests', planned)

const errors = [...reads, ...plans].filter((r) => r.error).length, service = [...reads, ...plans].filter((r) => r.service).length
const times = reads.filter((r) => !r.error).map((r) => r.ms)
const [p50, p95] = [percentile(times, 50), percentile(times, 95)]
if (p50 !== null) console.log(`\nWhole server request for a reading, ${AT_ONCE} at a time: p50 ${(p50 / 1000).toFixed(2)} s, p95 ${(p95! / 1000).toFixed(2)} s. This is not how long a turn takes on the phone.`)
if (p50 !== null && p50 < 60) console.log('WARNING: that is too fast for a real AI. This server is probably replaying saved replies (npm run dev).')
console.log(`Errors: ${errors}, of them ${service} from the service or the connection after ${AGAIN + 1} tries. Extra tries: ${retries}.`)

const git = (...a: string[]) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
// Part of a test never replaces the last whole one.
const whole = complete && !only
const file = set === 'heldout' ? `.cache/eval-heldout${whole ? '' : '-partial'}.json` : `.cache/eval-${whole ? 'last' : 'partial'}.json`
mkdirSync('.cache', { recursive: true })
writeFileSync(file, JSON.stringify({
  set, date: new Date().toISOString(), commit: git('rev-parse', 'HEAD'), uncommittedChanges: git('status', '--porcelain') !== '', url, complete, only: only || null, ran, planned: asks,
  accuracy: overall, accuracyWithoutServiceErrors: answered, languages, kinds, categories: kindsOfReply, falseConfirmations: { ...untrue, ruleOfThree: untrue.hit ? null : ruleOfThree(untrue.n), elsewhere }, questionsBack: handled, planRequests: planned,
  serverRequestMs: { p50, p95, atOnce: AT_ONCE }, errors, serviceErrors: service, retries,
  cases: reads.map((r) => ({ id: r.c.id, ok: r.ok, falseConfirmation: r.untrue.length > 0, wrong: r.wrong, ms: Math.round(r.ms), got: r.out && { answer: r.out.answer, outcome: r.out.outcome, asked: r.out.asked, say: r.out.say } })),
  plans: plans.map((p) => ({ text: p.text, ok: p.ok, error: p.error, ms: Math.round(p.ms) })),
}, null, 1))
console.log(`Saved to ${file}`)
process.exitCode = !complete ? 2 : (overall.hit + planned.hit) / ran >= PASS ? 0 : 1
