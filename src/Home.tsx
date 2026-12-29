import { Link } from '@astryxdesign/core/Link'
import { List } from '@astryxdesign/core/List'
import { Heading } from '@astryxdesign/core/Heading'
import { VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { useMemo } from 'react'
import { briefing, isDue, recommend, type Job } from '../shared/core.ts'
import { Composer } from './Composer.tsx'
import { SiteFooter } from './Footer.tsx'
import { Listen } from './Listen.tsx'
import { pages } from './pages.ts'
import { Relay } from './Relay.tsx'
import { JobRow } from './Requests.tsx'
import { sampleJob, SCRIPTS } from './sample.ts'
import { Field } from './scenes/Field.tsx'
import { Slip } from './Slip.tsx'
import { addJob, current, removeJob, today, useData } from './store.ts'
import { go, Group } from './ui.tsx'

export const openSample = () => {
  // One sample at a time: a second look starts it afresh.
  current().jobs.filter((x) => x.sample).forEach((x) => removeJob(x.id))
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
  ['You approve every call.', 'You see who it will ring, the questions and the opening line first.'],
  ['It never buys or pays.', 'It asks. Every decision stays with you.'],
]
export function Home() {
  const d = useData()
  const job = useMemo(finished, [])
  const { best, why } = recommend(job)
  const day = today()
  const due = d.tasks.filter((t) => isDue(t, day))
  const open = d.jobs.filter((j) => !j.chosen).slice(0, 4)
  const { TaskRow } = pages.followups ?? {}
  const brief = briefing(d, day)
  return (
    <>
      <section className="tc-hero" aria-labelledby="hero-title">
        <Field className="tc-field" />
        <div className="tc-veil" aria-hidden />
        <div className="tc-hero-foot">
          <h1 id="hero-title" className="tc-h1">Place one call.<br />We’ll make the rest.</h1>
          <div className="tc-hero-side">
            <p>trunkcall phones shops and people for you, in Hindi or English, and brings back what they said. <Link href="#/how#today">It’s a prototype.</Link></p>
            <Composer />
          </div>
        </div>
      </section>
      {(due.length > 0 || open.length > 0) && (
        <VStack gap={8} className="tc-wrap pt-16">
          {brief && <Text as="p" type="large">{brief}</Text>}
          {TaskRow && due.length > 0 && <Group title="Due now" count={due.length}><List hasDividers>{due.map((t) => <TaskRow key={t.id} t={t} />)}</List></Group>}
          {open.length > 0 && <Group title="Open calls"><List hasDividers>{open.map((j) => <JobRow key={j.id} j={j} />)}</List></Group>}
        </VStack>
      )}
      <Listen />
      <section id="result" aria-labelledby="result-t" className="tc-wrap tc-result">
        <div>
          <h2 id="result-t" className="tc-h2">Three shops called. One clear pick.</h2>
          {why && <p className="tc-lead">{why}</p>}
          <p>Tap any answer to see the words behind it. These businesses are made up.</p>
        </div>
        <div className="tc-slips">
          {job.shops.map((s) => (
            <Slip key={s.id} shop={s} questions={job.questions} best={s === best} quotes={false}
              header={<VStack gap={0.5}><Heading level={3}>{s.name}</Heading><Text type="supporting" color="secondary">{s === best ? 'Best pick' : s.status === 'no_answer' ? 'No answer. Nothing filled in.' : 'Answered'}</Text></VStack>} />
          ))}
        </div>
      </section>
      <section id="rules" aria-label="Rules it keeps" className="tc-wrap tc-rules">
        {RULES.map(([rule, more]) => <div key={rule}><h2>{rule}</h2><p>{more}</p></div>)}
      </section>
      <Relay />
      <SiteFooter />
    </>
  )
}
