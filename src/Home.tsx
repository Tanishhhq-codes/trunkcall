import { List } from '@astryxdesign/core/List'
import { Theme } from '@astryxdesign/core/theme'
import { VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { briefing, isDue, recommend, type Job } from '../shared/core.ts'
import { Composer } from './Composer.tsx'
import { SiteFooter } from './Footer.tsx'
import { defaultThemeSlug, themes } from './astryx-themes.ts'
import { Ledger } from './Ledger.tsx'
import { Hear } from './Hear.tsx'
import { Listen } from './Listen.tsx'
import { pages } from './pages.ts'
import { Relay } from './Relay.tsx'
import { onScroll, Rise, useRise } from './reveal.tsx'
import { JobRow } from './Requests.tsx'
import { sampleJob, SCRIPTS } from './sample.ts'
import { Bloom, strike } from './scenes/Bloom.tsx'
import { Wire } from './Wire.tsx'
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
/** The three rules, lit word by word as they are read past. */
function Rules() {
  const box = useRef<HTMLElement>(null)
  useEffect(() => onScroll(() => box.current?.querySelectorAll<HTMLElement>('.h-rule').forEach((el) => {
    const b = el.getBoundingClientRect()
    el.style.setProperty('--p', `${Math.min(1, Math.max(0, (innerHeight * 0.92 - b.top) / (innerHeight * 0.5)))}`)
  })), [])
  return (
    <section id="rules" ref={box} aria-label="Rules it keeps" className="h-rules h-grid">
      <span data-wire="coil" className="h-mark is-rules-in" />
      {RULES.map(([rule, more], i) => {
        const words = rule!.split(' ')
        return <div key={rule} className="h-rule"><h2>{words.map((w, k) => <span key={k} style={{ '--at': k / words.length } as CSSProperties}>{`${w} `}</span>)}</h2><p>{more}{i === 0 && <Hear src="/voice/sample-0.mp3" label="Hear the first sentence" />}</p></div>
      })}
      <span data-wire className="h-mark is-rules" />
    </section>
  )
}

export function Home() {
  const d = useData()
  const job = useMemo(finished, [])
  const { best, why } = recommend(job)
  const day = today()
  const due = d.tasks.filter((t) => isDue(t, day))
  const open = d.jobs.filter((j) => !j.chosen).slice(0, 4)
  const { TaskRow } = pages.followups ?? {}
  const brief = briefing(d, day)
  const side = useRise<HTMLDivElement>(), lead = useRise<HTMLDivElement>()
  return (
    <>
      <div className="h-home">
        <Bloom />
        <Wire />
        <section className="h-hero" aria-labelledby="hero-title" onPointerDown={strike}>
          <div className="h-hero-art" data-bloom="1,0.34,-0.3" />
          <div className="h-grid">
            <Rise as="h1" id="hero-title" className="h-t8" lines={['Place one call.', 'We’ll make the rest.']} />
            <p className="h-lead">trunkcall phones shops and people for you, in Hindi or English, and brings back what they said. <a href="#/how#today">It’s a prototype.</a></p>
            <div ref={side} className="h-hero-ask"><div className="h-up"><Composer id="ask" /></div></div>
          </div>
          <span data-wire="coil" className="h-mark is-stem" /><span data-wire className="h-mark is-stem-end" />
        </section>
        {(due.length > 0 || open.length > 0) && (
          <div className="h-grid h-yours"><VStack gap={8}>
            {brief && <Text as="p" type="large">{brief}</Text>}
            {TaskRow && due.length > 0 && <Group title="Due now" count={due.length}><List hasDividers>{due.map((t) => <TaskRow key={t.id} t={t} />)}</List></Group>}
            {open.length > 0 && <Group title="Open calls"><List hasDividers>{open.map((j) => <JobRow key={j.id} j={j} />)}</List></Group>}
          </VStack></div>
        )}
        <Listen />
        <Theme theme={themes[defaultThemeSlug]} mode="light">
          <section id="result" aria-labelledby="result-t" className="h-paper" data-cover>
            <span data-wire className="h-mark is-paper-in" />
            <div className="h-grid">
              <Rise id="result-t" className="h-t7" lines={['Three shops called.', 'One clear pick.']} />
              <div ref={lead} className="h-why">{why && <p className="h-up">{why}</p>}<p className="h-up">Tap an answer to hear the words behind it. These businesses are made up.</p></div>
              <Ledger job={job} best={best} />
            </div>
            <span data-wire className="h-mark is-paper-out" />
          </section>
        </Theme>
        <Rules />
        <Relay />
        <section className="h-last" aria-labelledby="last-t">
          <div className="h-last-art" data-bloom="1,0.1,0" onPointerDown={strike} />
          <span data-wire className="h-mark is-last" />
          <div className="h-grid">
            <Rise id="last-t" className="h-t7" lines={['Your turn.', 'Who should we ring?']} />
            <Composer />
          </div>
        </section>
      </div>
      <SiteFooter />
    </>
  )
}
