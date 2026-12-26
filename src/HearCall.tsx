/** A recorded sample call to listen to. It plays one file: no microphone, no server, no phone. */
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { Pause, Play, RotateCcw, Store, Volume2, VolumeX } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CaptionTape } from './CaptionTape.tsx'
import { Cord } from './Cord.tsx'
import { Elephant } from './Elephant.tsx'
import { CUES } from './hear-cues.ts'
import { proof, SCENARIOS, type Scenario } from './hear.ts'
import { Paper } from './Paper.tsx'
import { Practice } from './Practice.tsx'
import { SlipRow } from './Slip.tsx'
import { plugIn, ring, thump } from './sounds.ts'
import { addJob, current, newJob, newShop, removeJob, setSettings, useData } from './store.ts'
import { Lamp } from './Switchboard.tsx'
import { go } from './ui.tsx'
import { hush, onHush } from './voice.ts'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** One audio file and where it has got to. `range` plays just that stretch; `place` is where the call itself carries on from after one. */
function usePlayer(src: string, quiet: boolean) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const stopAt = useRef(Infinity)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const [left, setLeft] = useState<number>()
  useEffect(() => {
    const a = new Audio(src)
    a.preload = 'none'
    a.onplaying = () => setPlaying(true)
    a.onpause = a.onended = () => (setPlaying(false), setAt(a.currentTime))
    a.onerror = () => setFailed(true)
    audio.current = a
    stopAt.current = Infinity
    setAt(0)
    setPlaying(false)
    setFailed(false)
    setLeft(undefined)
    const off = onHush(() => a.pause())
    return () => (off(), (a.onpause = null), a.pause())
  }, [src])
  useEffect(() => void (audio.current!.muted = quiet), [quiet, src])
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      const a = audio.current!
      if (a.currentTime >= stopAt.current) a.pause()
      setAt(Math.min(a.currentTime, stopAt.current))
    }, 40)
    return () => clearInterval(t)
  }, [playing])
  const play = (range?: [number, number]) => {
    const a = audio.current!
    hush()
    setFailed(false)
    if (range) {
      if (left === undefined) setLeft(a.currentTime)
      a.currentTime = range[0]
    } else {
      const from = left ?? a.currentTime
      a.currentTime = from >= a.duration - 0.1 ? 0 : from
      setLeft(undefined)
    }
    setAt(a.currentTime)
    stopAt.current = range?.[1] ?? Infinity
    setPlaying(true)
    a.play().catch((e) => e.name !== 'AbortError' && (setPlaying(false), setFailed(true)))
  }
  /** Some phones only let a sound start during a tap. This spends the tap now, so the call may start after the ring. */
  const unlock = () => { void audio.current!.play().catch(() => {}); audio.current!.pause() }
  return { at, place: left ?? at, playing, failed, play, unlock }
}

/** You play the shop, in the same practice call every request has. Kept as a request only if you said something. */
function BeTheShop({ s, onStart }: { s: Scenario; onStart: () => void }) {
  const { jobs } = useData()
  const [id, setId] = useState('')
  const job = jobs.find((j) => j.id === id)
  const start = () => {
    onStart()
    hush()
    const j = newJob({ currency: 'INR', what: s.what, place: s.place, questions: s.questions, shops: [newShop({ name: `${s.shop} (you)` })] })
    addJob(j)
    setId(j.id)
  }
  const close = () => {
    const said = current().jobs.find((j) => j.id === id)?.shops[0]!.status !== 'new'
    setId('')
    if (said) go(`requests/${id}`)
    else removeJob(id)
  }
  return (
    <>
      <Button size="lg" label="Now you be the shopkeeper" icon={<Store size={16} />} onClick={start} />
      {job && <Practice job={job} shop={job.shops[0]!} mode="practice" onClose={close} />}
    </>
  )
}

/** The top of the home page: the pitch, the elephant that dials, the tape its call is printed on and the slip the answers land on. */
export function HearCall({ onPlay, children }: { onPlay: () => void; children: ReactNode }) {
  const [id, setId] = useState(SCENARIOS[0]!.id)
  const s = SCENARIOS.find((x) => x.id === id)!
  const quiet = useData().settings.voice === 'off'
  const player = usePlayer(`/voice/hear-${s.id}.mp3`, quiet)
  const length = CUES[s.id]!.at(-1)![1]
  const over = player.place >= length - 0.1
  const [ringing, setRinging] = useState(false)
  const timer = useRef(0)
  const hangUp = () => (clearTimeout(timer.current), setRinging(false))
  useEffect(() => { const off = onHush(hangUp); return () => (off(), clearTimeout(timer.current)) }, [])
  // Answers stay on the slip once they are stamped, whatever is played after.
  const [reached, setReached] = useState(0)
  useEffect(() => setReached(0), [id])
  useEffect(() => setReached((r) => Math.max(r, player.at)), [player.at])
  const stamped = s.answers.filter((a) => reached >= CUES[s.id]![proof(s, a)]![1] - 0.05).length
  useEffect(() => { if (stamped) { const t = setTimeout(thump, 360); return () => clearTimeout(t) } }, [stamped])
  const desk = useRef<HTMLDivElement>(null)
  const live = ringing || player.playing
  const begun = reached > 0 || live
  useEffect(() => { if (begun) desk.current?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }) }, [begun])
  const pick = (to: string) => (hush(), hangUp(), setId(to))
  const start = () => {
    onPlay()
    if (live) return
    if (player.place > 0 && !over) return player.play()
    // The plug goes in, it rings once, and the shop picks up.
    hush()
    player.unlock()
    setRinging(true)
    plugIn()
    timer.current = window.setTimeout(() => { hangUp(); player.play() }, 1250)
    setTimeout(ring, 160)
  }
  return (
    <section aria-labelledby="hero-title" className="tc-hero" id="hear">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-4 px-5 pt-6 sm:px-8 lg:grid-cols-2 lg:gap-8 lg:pt-6">
        {children}
        <div className="tc-stand">
      <fieldset className="tc-chips">
        <legend className="sr-only">Pick a sample call</legend>
        {SCENARIOS.map((x) => (
          <label key={x.id}><input type="radio" name="sample-call" checked={x.id === id} onChange={() => pick(x.id)} />{x.label}</label>
        ))}
      </fieldset>
          <Elephant id={id} onPick={pick} />
          <div className="tc-desk">
            <span data-drop="call" className={`tc-jack ${live ? 'is-live' : ''}`} aria-hidden />
            <span data-rest className="tc-rest" aria-hidden />
            <VStack gap={1.5}>
              <HStack gap={3} vAlign="center">
                <Lamp state={ringing ? 'ringing' : player.playing ? 'answered' : over ? 'done' : 'idle'} text={ringing ? 'Ringing' : player.playing ? 'On the line' : over ? 'Call over' : player.place > 0 ? 'On hold' : 'Ready'} />
                <Button size="sm" variant="ghost" label={quiet ? 'Sound off' : 'Sound on'} aria-pressed={!quiet} icon={quiet ? <VolumeX size={14} /> : <Volume2 size={14} />} onClick={() => setSettings({ voice: quiet ? 'sarvam' : 'off' })} />
              </HStack>
              <HStack gap={2} vAlign="center" wrap="wrap">
                {live
                  ? <Button size="lg" variant="primary" label="Pause" icon={<Pause size={16} />} onClick={() => (hush(), hangUp())} />
                  : <Button size="lg" variant="primary" label={over ? 'Hear it again' : player.place > 0 ? 'Resume' : 'Hear the call'} icon={over ? <RotateCcw size={16} /> : <Play size={16} />} onClick={start} />}
                <BeTheShop s={s} onStart={onPlay} />
              </HStack>
            </VStack>
          </div>
        </div>
      </div>
      <div ref={desk} className="scroll-mb-4">
        {player.failed && <Text color="secondary" role="alert" justify="center" as="p">The recording did not load. Check your connection and try again.</Text>}
        <CaptionTape s={s} at={player.at} note={ringing ? `Ringing ${s.shop}…` : begun ? undefined : 'A recorded sample with a made-up shop. No phone rings.'} />
        {begun && (
          <motion.section aria-label="Sample call" className="mx-auto w-full max-w-7xl px-5 sm:px-8" initial={still() ? false : { y: -28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 22 }}>
            <Paper aria-live="polite" className="tc-printed">
              <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                <Heading level={2} type="display-3">{s.shop}</Heading>
                <Text type="supporting" color="secondary" hasTabularNumbers>{`Sample, made-up shop. ${clock(player.at)} of ${clock(length)}`}</Text>
              </HStack>
              <div className="grid gap-x-10 gap-y-3 md:grid-cols-3">
                {s.questions.map((q) => {
                  const a = s.answers.find((x) => x.id === q.id)!
                  const said = CUES[s.id]![proof(s, a)]!
                  const done = reached >= said[1] - 0.05
                  return (
                    <VStack key={`${s.id}${q.id}`} data-answer={q.id}>
                      {done ? <SlipRow label={q.label} value={a.value} words={`“${a.quote}”`} sure fresh tapWord="Replay" onTap={() => (onPlay(), hangUp(), player.play(said))} /> : <SlipRow label={q.label} />}
                    </VStack>
                  )
                })}
              </div>
            </Paper>
          </motion.section>
        )}
      </div>
      <Cord from="[data-trunk]" to={live ? '[data-drop="call"]' : '[data-rest]'} sag={14} onPlug={start} />
    </section>
  )
}
