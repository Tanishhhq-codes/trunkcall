/** The landing story: a cinematic hero, then the case for trunkcall, told in the order a judge asks questions. */
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Icon } from '@astryxdesign/core/Icon'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { ArrowRight, AudioLines, BadgeCheck, Bike, Brain, CalendarClock, Clock, Cpu, GraduationCap, HardDrive, MapPin, Mic, PhoneCall, Play, Scale, ShieldCheck, Smartphone, Stethoscope, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { recommend, show, verify, type Question } from '../shared/core.ts'
import { Faq } from './Learn.tsx'
import { PhoneDemo } from './PhoneDemo.tsx'
import { newJob, newShop } from './store.ts'
import { go } from './ui.tsx'

const Sparkle = () => (
  <svg width="16" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="rova-star"><path d="M12 2.6C12.55 2.6 12.88 3.15 13.08 4.7c.62 4.7 1.52 5.6 6.22 6.22 1.55.2 2.1.53 2.1 1.08s-.55.88-2.1 1.08c-4.7.62-5.6 1.52-6.22 6.22-.2 1.55-.53 2.1-1.08 2.1s-.88-.55-1.08-2.1c-.62-4.7-1.52-5.6-6.22-6.22C3.15 12.88 2.6 12.55 2.6 12s.55-.88 2.1-1.08c4.7-.62 5.6-1.52 6.22-6.22C11.12 3.15 11.45 2.6 12 2.6Z" /></svg>
)

/** Counts up once when it comes into view. */
function Count({ to, decimals = 0, prefix = '', suffix = '', delay = 0 }: { to: number; decimals?: number; prefix?: string; suffix?: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(still ? to : 0)
  useEffect(() => {
    if (still || !ref.current) return
    let raf = 0, t0 = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return
      io.disconnect()
      const tick = (t: number) => {
        t0 ||= t + delay
        const p = Math.min(1, Math.max(0, (t - t0) / 1500))
        setN(to * (1 - (1 - p) ** 3))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, { threshold: 0.25 })
    io.observe(ref.current)
    return () => (io.disconnect(), cancelAnimationFrame(raf))
  }, [])
  return <span ref={ref} className="tabular-nums">{prefix}{n.toFixed(decimals)}{suffix}</span>
}

/** Measured on 23 Dec 2026 with live keys: 6 requests at 1.2 to 1.6 s; 46 of 48 shops across 4 searches had a number. 95% is `npm run eval`, 20 of 21 on the first try. The last one is a rule in code. */
const STATS: [ReactNode, string][] = [
  [<Count to={1.5} decimals={1} prefix="~" suffix="s" />, 'to understand a Hinglish request'],
  [<Count to={96} suffix="%" delay={90} />, 'of test shops came with a callable number'],
  [<Count to={95} suffix="%" delay={180} />, 'test requests and shop replies read correctly'],
  [<Count to={0} delay={270} />, 'calls placed without your approval'],
]
const STACK: [LucideIcon, string][] = [[Mic, 'Saaras'], [Brain, 'Sarvam 105B'], [PhoneCall, 'Voice Agents'], [AudioLines, 'Bulbul']]

export function Hero({ children, busy, sample }: { children: ReactNode; busy: boolean; sample: () => void }) {
  return (
    <section className="rova-stage relative isolate overflow-hidden" aria-labelledby="hero-title">
      <div className="rova-grain" aria-hidden />
      <div className="mx-auto grid w-full max-w-7xl gap-x-10 gap-y-4 px-5 sm:px-8 lg:grid-cols-[1.2fr_1fr]">
        <VStack gap={6} vAlign="center" className="min-w-0 pt-12 lg:py-12">
          <a href="#/how" className="rova-badge rova-in self-start" style={{ ['--d' as string]: '0.1s' }}><Sparkle />Voice AI that phones India’s local shops</a>
          <h1 id="hero-title" className="rova-h1">
            <span className="rova-line"><span className="rova-in" style={{ ['--d' as string]: '0.2s' }}>Stop calling around.</span></span>
            <span className="rova-line"><span className="rova-in" style={{ ['--d' as string]: '0.35s' }}>Just tell <em>trunkcall.</em></span></span>
          </h1>
          <Text as="p" type="large" color="secondary" textWrap="pretty" className="rova-in max-w-xl" style={{ ['--d' as string]: '0.55s' }}>
            Say what you need in Hindi, Hinglish or English. trunkcall finds nearby shops, calls them once you approve, and brings back prices you can compare.
          </Text>
          <VStack className="rova-in rova-ask w-full max-w-2xl" style={{ ['--d' as string]: '0.7s' }}>{children}</VStack>
          <HStack gap={4} vAlign="center" wrap="wrap" className="rova-in" style={{ ['--d' as string]: '0.85s' }}>
            <Button size="lg" label="Hear a sample call" icon={<Icon icon={Play} size="sm" />} onClick={sample} />
            <HStack gap={3} vAlign="center">
              <HStack gap={0} vAlign="center" className="rova-rings" aria-hidden>
                {STACK.map(([icon, name], i) => <span key={name} className="rova-ring" style={{ zIndex: 5 - i }} title={name}><span><Icon icon={icon} size="sm" /></span></span>)}
              </HStack>
              <Text type="supporting" color="secondary">Built on Sarvam</Text>
            </HStack>
          </HStack>
        </VStack>
        <PhoneDemo busy={busy} />
      </div>
      <div className="relative mx-auto grid w-full max-w-7xl grid-cols-2 gap-x-6 gap-y-6 px-5 py-12 sm:px-8 md:grid-cols-4">
        {STATS.map(([value, label]) => (
          <VStack key={label} gap={1}>
            <Text type="display-3" color="accent" hasTabularNumbers>{value}</Text>
            <Text type="supporting" color="secondary" textWrap="balance">{label}</Text>
          </VStack>
        ))}
      </div>
    </section>
  )
}

/** Words turn from grey to white as you scroll past them. */
const SAID = 'Find a shop. Find its number. Call. Ask. Wait. Ask the next one. Forget who said what. Or tell trunkcall once.'
function Statement() {
  const words = SAID.split(' ')
  return (
    <section aria-labelledby="problem-t" className="rova-statement mx-auto w-full max-w-5xl px-6">
      <VStack gap={6}>
        <Heading level={2}><span id="problem-t">How many calls does one simple task take?</span></Heading>
        <p>{words.map((w, i) => <span key={i} className={i >= words.length - 4 ? 'is-rova' : ''} style={{ ['--p' as string]: i / words.length }}>{w} </span>)}</p>
        <Text as="p" type="large" color="secondary" textWrap="pretty" className="max-w-2xl">Local shops, clinics and repair centres in India rarely list prices online. Comparing them means picking up the phone.</Text>
      </VStack>
    </section>
  )
}

/** Three made-up replies, read by the same rules that read a real call. */
const PROOF: Question[] = [
  { id: 'price', label: 'Price', kind: 'money', hi: '', en: '' },
  { id: 'stock', label: 'Available', kind: 'yesno', hi: '', en: '' },
  { id: 'warranty', label: 'Warranty', kind: 'text', hi: '', en: '' },
]
const REPLIES = [
  { name: 'Example Computers', text: 'Haan ji stock hai. Saadhe paanch hazaar final, 5 saal warranty.', answers: [{ id: 'price', value: '5500', quote: 'Saadhe paanch hazaar final' }, { id: 'stock', value: 'yes', quote: 'stock hai' }, { id: 'warranty', value: '5 years', quote: '5 saal warranty' }] },
  { name: 'Example Digital', text: '5200 plus GST. Stock hai.', answers: [{ id: 'price', value: '5200', quote: '5200 plus GST' }, { id: 'stock', value: 'yes', quote: 'Stock hai' }] },
  { name: 'Example Infotech', text: '', answers: [] },
]
function Proof() {
  const job = useMemo(() => newJob({ what: '1TB SSD', questions: PROOF, sample: true, shops: REPLIES.map((r) => newShop({ name: r.name, status: r.text ? 'answered' : 'no_answer', answer: r.text ? verify({ answers: r.answers }, PROOF, [{ who: 'shop', text: r.text }]).answer : {} })) }), [])
  const { best } = recommend(job)
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {job.shops.map((s) => (
        <VStack key={s.id} gap={4} className={`rova-reveal rounded-3xl border p-6 ${s === best ? 'rova-proof-best' : 'border-[var(--color-border)]'}`}>
          <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap"><Heading level={3}>{s.name}</Heading><Text type="supporting" weight="semibold">{s === best ? 'Best pick' : s.status === 'no_answer' ? 'No answer' : 'Not picked'}</Text></HStack>
          {s.status === 'no_answer' ? <Text as="p" color="secondary" textWrap="pretty">Nobody picked up, so nothing is filled in. trunkcall never guesses, and never redials without asking you.</Text> : PROOF.map((q) => {
            const f = s.answer[q.id]
            return (
              <VStack key={q.id} gap={0.5}>
                <HStack gap={2} hAlign="between" vAlign="center"><Text color="secondary">{q.label}</Text><Text type={q.kind === 'money' ? 'large' : undefined} weight="semibold" hasTabularNumbers>{!f ? 'Not said' : f.by === 'unsure' ? `Maybe ${show(f, q.kind)}` : show(f, q.kind)}</Text></HStack>
                {f && <Text type="supporting" color="secondary">{`“${f.quote}”`}</Text>}
              </VStack>
            )
          })}
          {s.answer.price?.by === 'unsure' && <Text as="p" type="supporting" textWrap="pretty">Looks cheaper, but GST is still to be added. So it is a Maybe, and cannot win.</Text>}
        </VStack>
      ))}
    </div>
  )
}

const RULES: [string, string][] = [
  ['You approve every call', 'You see the shops, the questions and the first line. Nothing dials before that.'],
  ['It says it is an AI', 'In the first sentence of each call, along with whom it is calling for.'],
  ['It never buys or books', 'trunkcall only asks. It cannot order, pay or commit you to anything.'],
  ['It shows its proof', 'The shop’s own words sit under every answer, and doubt is shown as doubt.'],
]

const Section = ({ id, kicker, title, sub, children }: { id: string; kicker: string; title: ReactNode; sub?: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-t`} className="mx-auto w-full max-w-6xl scroll-mt-20 px-6">
    <VStack gap={8}>
      <VStack gap={3} className="rova-reveal max-w-3xl">
        <Text type="label" color="accent">{kicker}</Text>
        <Heading level={2} type="display-2" textWrap="balance"><span id={`${id}-t`}>{title}</span></Heading>
        {sub && <Text as="p" type="large" color="secondary" textWrap="pretty">{sub}</Text>}
      </VStack>
      {children}
    </VStack>
  </section>
)
const Tile = ({ icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) => (
  <VStack gap={3} className="rova-reveal rova-lift rounded-3xl border border-[var(--color-border)] p-6">
    <Icon icon={icon} color="accent" />
    <Heading level={3}>{title}</Heading>
    <Text as="p" color="secondary" textWrap="pretty">{children}</Text>
  </VStack>
)

const FEATURES: [LucideIcon, string, string, string][] = [
  [Mic, 'One instruction in, work done out', '“1TB SSD chahiye, Meerut mein best price dhundho.” Typed or spoken. No forms. trunkcall works out what you need, where, and what to ask.', 'lg:col-span-3'],
  [MapPin, 'Finds real shops nearby', 'With ratings, distance and phone numbers. You see the list first, and only the shops you approve are called.', 'lg:col-span-3'],
  [PhoneCall, 'Real phone calls in your language', 'The heart of trunkcall. It talks to each shop in Hindi, Hinglish or English and switches when the shopkeeper does. It says it is an AI calling for you, asks your questions, and handles interruptions and “baad mein call karo”.', 'sm:col-span-2 lg:col-span-6'],
  [BadgeCheck, 'Verified answers, not guesses', 'Price, stock, warranty, timing. Nothing is shown as confirmed unless a person said it on the call, and their words are kept beside it.', 'lg:col-span-3'],
  [Scale, 'One table, one recommendation', 'Cheapest, fastest and best rated side by side, with a clear pick and the reason for it.', 'lg:col-span-3'],
  [CalendarClock, 'Memory and follow-up', '“Sharma Motors quoted ₹1,200 on 23 Dec” stays saved. If a shop promised a quotation tomorrow, trunkcall tracks it and reminds you.', 'lg:col-span-3'],
  [ShieldCheck, 'You stay in control', 'Approval before any call. trunkcall asks and compares, but it never books, orders or pays.', 'lg:col-span-3'],
]
const CASES: [LucideIcon, string, string][] = [
  [HardDrive, 'Electronics prices', '“1TB SSD ₹6,000 tak” : stock, price and warranty from three stores.'],
  [Bike, 'Repairs and servicing', 'Bike, phone or AC: cost, time taken and pickup, compared.'],
  [Stethoscope, 'Clinic appointments', 'Which dentist has a slot tomorrow, and what the visit costs.'],
  [UtensilsCrossed, 'Tables and catering', 'A table for four tonight, or 2 kg kaju katli for Diwali.'],
  [GraduationCap, 'Tuition and classes', 'Fees, batch timings and seats left, without ten calls.'],
  [Smartphone, 'Is my order ready?', 'Ask the tailor, the printer or the repair shop, and get a time.'],
]

export function Pitch({ sample }: { sample: () => void }) {
  return (
    <VStack gap={10} className="rova-sections py-10">
      <Statement />
      <Section id="proof" kicker="Example: 1TB SSD" title={<>Not just answers. Answers you can <em className="rova-em">verify.</em></>} sub="trunkcall does not grab the lowest number it hears. It picks the lowest one a shop actually confirmed.">
        <Proof />
      </Section>

      <Section id="features" kicker="What trunkcall does" title={<>It doesn’t just answer questions. It <em className="rova-em">calls the real world</em> for you.</>} sub="In your language, and it comes back with verified answers.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {FEATURES.map(([icon, title, body, span], i) => (
            <VStack key={title} gap={3} className={`rova-reveal rova-lift rounded-3xl border p-6 ${span} ${i === 2 ? 'rova-glow border-[var(--color-accent)]' : 'border-[var(--color-border)]'}`}>
              <HStack gap={3} vAlign="center"><Icon icon={icon} color="accent" /><Text color="secondary" hasTabularNumbers>{i + 1}</Text></HStack>
              <Heading level={3}>{title}</Heading>
              <Text as="p" color="secondary" textWrap="pretty">{body}</Text>
            </VStack>
          ))}
        </div>
      </Section>

      <Section id="stack" kicker="How it is built" title="Four Sarvam products, one honest pipeline." sub="Indian speech in, a verified answer out. Each step is a Sarvam product, and the last step is plain code the AI cannot override.">
        <div className="rova-flow grid gap-3 md:grid-cols-5">
          {([[Mic, 'Saaras v4', 'Hears your request in Hinglish or Hindi'], [Brain, 'Sarvam 105B', 'Turns it into shops to find and questions to ask'], [PhoneCall, 'Voice Agents', 'Places the call and talks to the shopkeeper'], [Cpu, 'Sarvam 105B', 'Reads the call and pulls out each answer with its quote'], [BadgeCheck, 'trunkcall rules', 'Code checks every quote, then ranks the offers']] as [LucideIcon, string, string][]).map(([icon, name, what], i) => (
            <VStack key={i} gap={2} className="rova-reveal relative rounded-3xl border border-[var(--color-border)] p-5">
              <HStack gap={2} vAlign="center"><Icon icon={icon} color="accent" /><Text type="supporting" color="secondary" hasTabularNumbers>0{i + 1}</Text></HStack>
              <Text weight="semibold">{name}</Text>
              <Text type="supporting" color="secondary" textWrap="pretty">{what}</Text>
              {i < 4 && <span className="rova-flow-arrow" aria-hidden><Icon icon={ArrowRight} size="sm" color="accent" /></span>}
            </VStack>
          ))}
        </div>
        <Text type="supporting" color="secondary">Bulbul v4 gives trunkcall its voice in practice and sample calls. Shops come from Google Maps.</Text>
      </Section>

      <Section id="rules" kicker="Safety" title="Your assistant. Your rules.">
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {RULES.map(([t, b]) => <VStack key={t} gap={2} className="rova-reveal border-t border-[var(--color-border-emphasized)] pt-5"><Heading level={3}>{t}</Heading><Text as="p" color="secondary" textWrap="pretty">{b}</Text></VStack>)}
        </div>
      </Section>

      <Section id="uses" kicker="What people use it for" title="Anything you would otherwise phone around for.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{CASES.map(([icon, t, b]) => <Tile key={t} icon={icon} title={t}>{b}</Tile>)}</div>
      </Section>

      <Section id="questions" kicker="Questions" title="Before you try it."><Faq /></Section>

      <section aria-labelledby="cta-t" className="mx-auto w-full max-w-6xl px-6">
        <VStack gap={5} hAlign="center" className="rova-reveal rova-cta relative overflow-hidden rounded-[2rem] border border-[var(--color-border)] px-6 py-14">
          <Icon icon={Clock} color="accent" />
          <Heading level={2} type="display-2" justify="center" textWrap="balance"><span id="cta-t">Say it once. <em className="rova-em">trunkcall</em> calls everyone.</span></Heading>
          <Text as="p" type="large" color="secondary" justify="center" textWrap="balance">Free to try. No sign-up. Your requests stay in your browser.</Text>
          <HStack gap={2} hAlign="center" wrap="wrap">
            <Button size="lg" variant="primary" label="Make a request" onClick={() => (document.querySelector('main, [data-rova-scroll]')?.scrollTo?.({ top: 0, behavior: 'smooth' }), document.querySelector<HTMLElement>('textarea')?.focus())} />
            <Button size="lg" label="Hear a sample call" icon={<Icon icon={Play} size="sm" />} onClick={sample} />
            <Button size="lg" variant="ghost" label="How it works" onClick={() => go('how')} />
          </HStack>
        </VStack>
      </section>
    </VStack>
  )
}
