/** trunkcall at work inside a phone. It plays the app's own made-up call through the app's own ranking, and has no way to reach a real shop. */
import { Button } from '@astryxdesign/core/Button'
import { Icon } from '@astryxdesign/core/Icon'
import { IconButton } from '@astryxdesign/core/IconButton'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { BadgeCheck, ChevronLeft, ChevronRight, MapPin, Mic, Pause, Phone, PhoneCall, PhoneOff, Play, Star, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { recommend, rupees, type Job } from '../shared/core.ts'
import { Cord } from './Cord.tsx'
import { recording, sampleJob, SCRIPTS } from './sample.ts'
import { hush, say } from './voice.ts'

const STEPS = ['Listening', 'Understanding', 'Finding shops', 'Asking you first', 'Calling', 'Talking', 'Answer'] as const
const LISTEN = 0, FIND = 2, APPROVE = 3, RING = 4, TALK = 5, ANSWER = 6
const HOLD = [4400, 3800, 3600, 4400, 2600, 0, 8000]
const REQUEST = 'Bike servicing ka rate pata karo, Meerut mein'
const ON_CALL = 'Sample Auto Care'
const LINES = SCRIPTS[ON_CALL]!.lines
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** The sample request as it stands when every call is over. */
const finished = (): Job => {
  const j = sampleJob()
  return { ...j, shops: j.shops.map((s) => ({ ...s, status: SCRIPTS[s.name]!.status, answer: SCRIPTS[s.name]!.answer })) }
}

function Island({ step, seconds, shops }: { step: number; seconds: number; shops: string[] }) {
  const open = step === RING || step === TALK
  const at = shops.indexOf(ON_CALL)
  return (
    <div className={`rova-island ${open ? 'is-open' : step === ANSWER ? 'is-wide' : ''}`}>
      {open ? (
        <VStack gap={2} className="rova-island-in">
          <HStack gap={2} vAlign="center" hAlign="between">
            <HStack gap={2} vAlign="center">
              <span className="rova-island-icon"><Phone size={15} aria-hidden /></span>
              <VStack gap={0}><Text weight="semibold">{ON_CALL}</Text><Text type="supporting" color="secondary">{step === RING ? 'Ringing…' : 'Simulated call'}</Text></VStack>
            </HStack>
            <Text weight="semibold" color="accent" hasTabularNumbers>{`0:${String(seconds).padStart(2, '0')}`}</Text>
          </HStack>
          <div className="rova-segments" aria-hidden>{shops.map((s, i) => <span key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} />)}</div>
          <Text type="supporting" color="secondary">{`Call ${at + 1} of ${shops.length}`}</Text>
        </VStack>
      ) : step === ANSWER ? <HStack gap={2} vAlign="center" className="rova-island-in"><BadgeCheck size={14} className="text-accent-bg" aria-hidden /><Text type="supporting">Calls finished</Text></HStack> : <span className="rova-lens" aria-hidden />}
    </div>
  )
}

const Row = ({ children, i = 0 }: { children: ReactNode; i?: number }) => <div className="rova-row" style={{ ['--i' as string]: i }}>{children}</div>
const Title = ({ children }: { children: string }) => <Text type="large" weight="semibold" textWrap="balance">{children}</Text>

function Screen({ step, line, job, approve }: { step: number; line: number; job: Job; approve: () => void }) {
  if (step === LISTEN) return (
    <VStack gap={5} hAlign="center" className="my-auto">
      <div className="rova-wave" aria-hidden>{Array.from({ length: 17 }, (_, i) => <span key={i} style={{ ['--i' as string]: i }} />)}</div>
      <p className="rova-heard">{REQUEST.split(' ').map((w, i) => <span key={i} style={{ ['--i' as string]: i }}>{w} </span>)}</p>
      <HStack gap={1.5} vAlign="center"><Mic size={14} aria-hidden /><Text type="supporting" color="secondary">Hindi, Hinglish or English</Text></HStack>
    </VStack>
  )
  if (step < FIND) return (
    <VStack gap={3}>
      <Title>Here is what I understood</Title>
      {[['What', job.what], ['Where', job.place], ['Shops to ask', String(job.shops.length)], ['To find out', job.questions.map((q) => q.label).join(', ')]].map(([k, v], i) => <Row key={k} i={i}><Text type="supporting" color="secondary">{k}</Text><Text weight="semibold">{v}</Text></Row>)}
    </VStack>
  )
  if (step === FIND) return (
    <VStack gap={3}>
      <Title>{`${job.shops.length} shops near ${job.place}`}</Title>
      {job.shops.map((s, i) => (
        <Row key={s.id} i={i}>
          <Text weight="semibold">{s.name}</Text>
          <HStack gap={3}><HStack gap={1} vAlign="center"><Star size={12} className="text-accent-bg" aria-hidden /><Text type="supporting" color="secondary">{`${s.rating} (${s.ratings})`}</Text></HStack><HStack gap={1} vAlign="center"><MapPin size={12} aria-hidden /><Text type="supporting" color="secondary">{`${s.km} km`}</Text></HStack></HStack>
        </Row>
      ))}
    </VStack>
  )
  if (step === APPROVE) return (
    <VStack gap={3}>
      <Title>{`Call ${job.shops.length} shops?`}</Title>
      <Row><Text type="supporting" color="secondary">First thing trunkcall says</Text><Text>“Namaste, main Trunk Call app se ek AI assistant bol raha hoon…”</Text></Row>
      <Row i={1}><Text type="supporting" color="secondary">It will ask about</Text><Text>{job.questions.map((q) => q.label.toLowerCase()).join(', ')}</Text></Row>
      <Button variant="primary" label="Approve" icon={<Icon icon={PhoneCall} size="sm" />} onClick={approve} />
      <Text type="supporting" color="secondary" justify="center">Nothing dials until you say yes.</Text>
    </VStack>
  )
  if (step <= TALK) return (
    <VStack gap={2} vAlign="end" className="rova-talk">
      {step === RING ? <Text color="secondary" justify="center">Waiting for the shop to pick up</Text> : LINES.slice(0, line + 1).map((l, i) => (
        <div key={i} className={`rova-said ${l.who === 'rova' ? 'is-rova' : 'is-shop'}`}>
          <Text type="supporting" weight="semibold" color={l.who === 'rova' ? 'accent' : 'secondary'}>{l.who === 'rova' ? 'trunkcall' : 'Shop'}</Text>
          <Text as="p">{l.text}</Text>
        </div>
      ))}
    </VStack>
  )
  const { best } = recommend(job)
  const price = job.questions[0]!.id
  return (
    <VStack gap={3}>
      {best && (
        <div className="rova-best">
          <span>Best confirmed price</span>
          <strong>{rupees(Number(best.answer[price]!.value))}</strong>
          <b>{best.name}</b>
          <q>{best.answer[price]!.quote}</q>
        </div>
      )}
      {job.shops.filter((s) => s !== best).map((s, i) => (
        <Row key={s.id} i={i + 1}>
          <HStack hAlign="between" vAlign="center" gap={2}><Text weight="semibold">{s.name}</Text>{s.answer[price] ? <Text weight="semibold" hasTabularNumbers>{rupees(Number(s.answer[price]!.value))}</Text> : <PhoneOff size={14} aria-hidden />}</HStack>
          <Text type="supporting" color="secondary">{s.answer[price] ? `“${s.answer[price]!.quote}”` : 'No answer'}</Text>
        </Row>
      ))}
    </VStack>
  )
}

export function PhoneDemo({ busy }: { busy: boolean }) {
  const job = useMemo(finished, [])
  const root = useRef<HTMLDivElement>(null)
  // With reduced motion it rests on the answer until someone presses play.
  const [{ step, line }, setAt] = useState({ step: still() ? ANSWER : LISTEN, line: 0 })
  const [playing, setPlaying] = useState(() => !still())
  const [sound, setSound] = useState(false)
  const [seen, setSeen] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const running = playing && seen
  const onCall = step === RING || step === TALK
  const to = (n: number) => setAt({ step: (n + STEPS.length) % STEPS.length, line: 0 })

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting), { threshold: 0.3 })
    io.observe(root.current!)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!running) return
    let live = true
    const next = () => live && setAt((a) => (a.step === TALK && a.line < LINES.length - 1 ? { ...a, line: a.line + 1 } : { step: (a.step + 1) % STEPS.length, line: 0 }))
    const l = LINES[line]!
    if (step === TALK && sound) {
      // Recorded once with Bulbul, so listening is free.
      void say(l.text, 'device', 'hinglish', l.who, recording(l)).then(next)
      return () => ((live = false), hush())
    }
    const t = setTimeout(next, step === TALK ? Math.max(2600, l.text.length * 38) : HOLD[step])
    return () => ((live = false), clearTimeout(t))
  }, [step, line, running, sound])
  useEffect(() => {
    if (!onCall) return setSeconds(0)
    if (!running) return
    const t = setInterval(() => setSeconds((n) => Math.min(59, n + 1)), 1000)
    return () => clearInterval(t)
  }, [onCall, running])

  return (
    <div ref={root} role="group" aria-label="Demo of trunkcall on a phone, with a simulated call" className="rova-phone-area">
      <div className="rova-phone-wrap">
        <div className="rova-phone">
          <div className="rova-screen">
            <HStack hAlign="between" className="rova-status" aria-hidden><span>9:41</span><span>5G</span></HStack>
            <Island step={step} seconds={seconds} shops={job.shops.map((s) => s.name)} />
            <div key={step === TALK ? RING : step} className={`rova-view ${onCall ? 'is-call' : ''}`}><Screen step={step} line={line} job={job} approve={() => to(RING)} /></div>
          </div>
        </div>
        <Cord cradle energy={busy ? 0.7 : running && step === TALK && !sound ? 0.3 : 0} className="rova-sling" />
      </div>
      <VStack gap={2} hAlign="center" className="w-full">
        <div className="rova-steps">{STEPS.map((s, i) => <button key={s} type="button" aria-label={`Step ${i + 1}: ${s}`} aria-current={i === step ? 'step' : undefined} onClick={() => to(i)}><span className={i < step ? 'is-done' : i === step ? 'is-now' : ''} /></button>)}</div>
        <HStack gap={1} vAlign="center" hAlign="center">
          <IconButton variant="ghost" label="Previous step" icon={<ChevronLeft />} onClick={() => to(step - 1)} />
          <IconButton variant="ghost" label={playing ? 'Pause demo' : 'Play demo'} icon={playing ? <Pause /> : <Play />} onClick={() => (!playing && step === ANSWER && to(LISTEN), setPlaying(!playing))} />
          <IconButton variant="ghost" label="Next step" icon={<ChevronRight />} onClick={() => to(step + 1)} />
          <IconButton variant="ghost" label={sound ? 'Mute demo' : 'Hear the demo call'} icon={sound ? <Volume2 /> : <VolumeX />} onClick={() => (!sound && (setPlaying(true), step !== TALK && to(RING)), setSound(!sound))} />
        </HStack>
        <Text type="supporting" color="secondary" justify="center">{`${STEPS[step]}. Simulated call, made-up shops.`}</Text>
      </VStack>
    </div>
  )
}
