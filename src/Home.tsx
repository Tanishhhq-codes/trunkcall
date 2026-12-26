import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Link } from '@astryxdesign/core/Link'
import { List } from '@astryxdesign/core/List'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { useMemo, useState, type ReactNode } from 'react'
import { briefing, isDue, recommend, type Job } from '../shared/core.ts'
import { coil } from './coil.ts'
import { Composer } from './Composer.tsx'
import { HearCall } from './HearCall.tsx'
import { useHealth } from './health.ts'
import { TaskRow } from './FollowUps.tsx'
import { SiteFooter } from './Footer.tsx'
import { JobRow } from './Requests.tsx'
import { sampleJob, SCRIPTS } from './sample.ts'
import { SampleBoard } from './SampleBoard.tsx'
import { Slip } from './Slip.tsx'
import { addJob, today, useData } from './store.ts'
import { go, Group } from './ui.tsx'

export const openSample = () => {
  const j = sampleJob()
  addJob(j)
  go(`requests/${j.id}`)
}

/** The sample request as it stands when every call is over. */
const finished = (): Job => {
  const j = sampleJob()
  return { ...j, shops: j.shops.map((s) => ({ ...s, lines: SCRIPTS[s.name]!.lines, status: SCRIPTS[s.name]!.status, answer: SCRIPTS[s.name]!.answer })) }
}

const RULES = [
  ['It says it is an AI.', 'In the first sentence of every call, along with whom it is calling for.'],
  ['It calls only after you approve.', 'You see who it will call, the questions and the opening line first.'],
  ['It never buys or pays.', 'It asks. Every decision stays with you.'],
]
const SARVAM = [
  ['Saaras', 'turns your Hindi, Hinglish or English speech into text.'],
  ['Sarvam 105B', 'works out what to ask, then reads each call.'],
  ['Voice Agents', 'place the real calls.'],
  ['Bulbul', 'is the voice on practice and sample calls.'],
]
const WIRE = coil([0, 8], [200, 8], 0, 6, 10)

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-t`} className="mx-auto w-full max-w-5xl scroll-mt-20 px-5 sm:px-8">
    <VStack gap={6}>
      <Heading level={2} type="display-3" textWrap="balance"><span id={`${id}-t`}>{title}</span></Heading>
      {children}
    </VStack>
  </section>
)

export function Home() {
  const d = useData()
  const h = useHealth()
  const [hushed, setHushed] = useState(0)
  const job = useMemo(finished, [])
  const { best } = recommend(job)
  const day = today()
  const due = d.tasks.filter((t) => isDue(t, day))
  const open = d.jobs.filter((j) => !j.chosen).slice(0, 4)
  const brief = briefing(d, day)
  return (
    <VStack gap={0} className="min-h-full">
      <VStack gap={10} className="pb-10">
        <HearCall onPlay={() => setHushed((n) => n + 1)}>
          <VStack gap={5}>
            <HStack gap={3} vAlign="center" wrap="wrap"><span className="tc-stamp is-prototype">PROTOTYPE</span><Link href="#/how#today">See what works today</Link></HStack>
            <h1 id="hero-title" className="tc-h1">Place one call. <em>We’ll make the rest.</em></h1>
            <Text as="p" type="large" color="secondary" textWrap="pretty">trunkcall is the AI that makes your phone calls for you. Say what you need in Hindi or English, approve the calls, and see what each place said.</Text>
            <Composer />
            {h?.try && h.try !== 'off' && <HStack><Button size="lg" label="Try it on your own phone" onClick={() => go('try')} /></HStack>}
          </VStack>
        </HearCall>
        {(due.length > 0 || open.length > 0) && (
          <VStack gap={8} className="mx-auto w-full max-w-3xl px-5 sm:px-8">
            {brief && <Text as="p" type="large">{brief}</Text>}
            {due.length > 0 && <Group title="Due now" count={due.length}><List hasDividers>{due.map((t) => <TaskRow key={t.id} t={t} />)}</List></Group>}
            {open.length > 0 && <Group title="Open requests"><List hasDividers>{open.map((j) => <JobRow key={j.id} j={j} />)}</List></Group>}
          </VStack>
        )}
        <Section id="switchboard" title="One request, three calls, one operator."><SampleBoard hushed={hushed} best={best?.name} /></Section>
        <Section id="result" title="Tap a price. Hear who said it.">
          <Text type="supporting" color="secondary">{`From the sample: ${job.what.toLowerCase()}. Made-up businesses.`}</Text>
          <div className="grid items-start gap-4 md:grid-cols-3">
            {job.shops.map((s) => (
              <Slip key={s.id} shop={s} questions={job.questions} best={s === best} quotes={false} onHear={() => setHushed((n) => n + 1)}
                header={<VStack gap={0.5}><Heading level={3}>{s.name}</Heading><Text type="supporting" color="secondary">{s === best ? 'Best pick' : s.status === 'no_answer' ? 'No answer. Nothing filled in.' : 'Answered'}</Text></VStack>} />
            ))}
          </div>
        </Section>
        <Section id="rules" title="Three rules.">
          <ol>
            {RULES.map(([rule, more], i) => (
              <li key={rule} className="border-t border-[var(--color-border)] py-4">
                <HStack gap={4}>
                  <Text color="accent" type="large" weight="bold">{i + 1}</Text>
                  <VStack gap={1}><Text type="large" weight="semibold">{rule}</Text><Text as="p" color="secondary">{more}</Text></VStack>
                </HStack>
              </li>
            ))}
          </ol>
        </Section>
        <Section id="sarvam" title="How Sarvam powers it">
          <ol className="grid gap-6 md:grid-cols-4 md:gap-0">
            {SARVAM.map(([name, what], i) => (
              <li key={name}>
                <VStack gap={2}>
                  <HStack vAlign="center">
                    <span className="tc-terminal" aria-hidden />
                    {i < SARVAM.length - 1 && <svg className="tc-wire hidden md:block" viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden><path d={WIRE} fill="none" stroke="currentColor" strokeWidth="2" /></svg>}
                  </HStack>
                  <Text as="p" className="md:pr-6"><Text weight="semibold">{name}</Text>{` ${what}`}</Text>
                </VStack>
              </li>
            ))}
          </ol>
        </Section>
      </VStack>
      <SiteFooter />
    </VStack>
  )
}
