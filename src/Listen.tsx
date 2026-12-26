/** The recorded sample call on the home page. It plays one file: no microphone, no server, no phone. */
import { Button } from '@astryxdesign/core/Button'
import { Text } from '@astryxdesign/core/Text'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CUES } from './hear-cues.ts'
import { phrases, proof, SCENARIOS } from './hear.ts'
import { Paper } from './Paper.tsx'
import { Ascii } from './scenes/Ascii.tsx'
import { SlipRow } from './Slip.tsx'
import { plugIn, ring, thump } from './sounds.ts'
import { useData } from './store.ts'
import { go } from './ui.tsx'
import { hush, onHush } from './voice.ts'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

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

export function Listen() {
  const [id, setId] = useState(SCENARIOS[0]!.id)
  const s = SCENARIOS.find((x) => x.id === id)!, cues = CUES[s.id]!
  const quiet = useData().settings.voice === 'off'
  const player = usePlayer(`/voice/hear-${s.id}.mp3`, quiet)
  const length = cues.at(-1)![1], over = player.place >= length - 0.1
  const [ringing, setRinging] = useState(false)
  const timer = useRef(0)
  const hangUp = () => (clearTimeout(timer.current), setRinging(false))
  useEffect(() => { const off = onHush(hangUp); return () => (off(), clearTimeout(timer.current)) }, [])
  // Answers stay on the slip once they are stamped, whatever is played after.
  const [reached, setReached] = useState(0)
  useEffect(() => setReached(0), [id])
  useEffect(() => setReached((r) => Math.max(r, player.at)), [player.at])
  const stamped = s.answers.filter((a) => reached >= cues[proof(s, a)]![1] - 0.05).length
  useEffect(() => { if (stamped) { const t = setTimeout(thump, 360); return () => clearTimeout(t) } }, [stamped])
  const live = ringing || player.playing
  const start = () => {
    if (player.place > 0 && !over) return player.play()
    // It rings once, and the shop picks up.
    hush()
    player.unlock()
    setRinging(true)
    plugIn()
    timer.current = window.setTimeout(() => { hangUp(); player.play() }, 1250)
    setTimeout(ring, 160)
  }
  const said = phrases(s), now = reached > 0 || live ? said[Math.max(0, cues.findIndex(([, end]) => player.at < end))] ?? said.at(-1) : undefined
  // Loud in the middle of a phrase, silent between two.
  const level = () => { if (!player.playing) return ringing ? 0.5 : 0; const t = performance.now() / 1000; return 0.35 + 0.3 * Math.abs(Math.sin(t * 7)) + 0.25 * Math.abs(Math.sin(t * 17)) }
  return (
    <section id="hear" aria-labelledby="hear-t" className="tc-wrap tc-listen">
      <div className="tc-listen-art">
        <Ascii shape="elephant" live={live} level={level} className="tc-ascii" />
        <div className="tc-caption" aria-live="off">
          {ringing ? <p>{`Ringing ${s.shop}…`}</p> : now ? <><span className={`tc-who ${now.who === 'shop' ? 'is-shop' : ''}`}>{now.who === 'shop' ? s.shop : 'trunkcall'}</span><p className="tc-hear-caption">{now.caption}</p><p className="tc-english">{now.english}</p></> : <p>A recorded sample with a made-up shop. No phone rings.</p>}
        </div>
      </div>
      <div className="tc-listen-side">
        <h2 id="hear-t" className="tc-h2">Hear it ask, so you don’t have to.</h2>
        <fieldset className="tc-tabs">
          <legend className="sr-only">Pick a sample call</legend>
          {SCENARIOS.map((x) => <label key={x.id}><input type="radio" name="sample-call" checked={x.id === id} onChange={() => (hush(), hangUp(), setId(x.id))} />{x.label}</label>)}
        </fieldset>
        <Paper aria-live="polite" className="tc-listen-slip">
          <div className="tc-slip-head"><strong>{s.shop}</strong><span className="tc-timer">{`${clock(player.at)} / ${clock(length)}`}</span></div>
          {s.questions.map((q) => {
            const a = s.answers.find((x) => x.id === q.id)!, words = cues[proof(s, a)]!
            return <div key={`${s.id}${q.id}`} data-answer={q.id}>{reached >= words[1] - 0.05 ? <SlipRow label={q.label} value={a.value} words={`“${a.quote}”`} sure fresh tapWord="Replay" onTap={() => (hangUp(), player.play(words))} /> : <SlipRow label={q.label} />}</div>
          })}
        </Paper>
        {player.failed && <Text color="secondary" role="alert" as="p">The recording did not load. Check your connection and try again.</Text>}
        <div className="tc-row-of">
          {live ? <Button size="lg" variant="primary" label="Pause" icon={<Pause size={16} />} onClick={() => (hush(), hangUp())} />
            : <Button size="lg" variant="primary" label={over ? 'Hear it again' : player.place > 0 ? 'Resume' : 'Hear the call'} icon={over ? <RotateCcw size={16} /> : <Play size={16} />} onClick={start} />}
          <Button size="lg" variant="ghost" label="Now you be the shopkeeper" onClick={() => go('try')} />
        </div>
      </div>
    </section>
  )
}
