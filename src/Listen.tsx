/** The recorded sample call on the home page. It plays one file: no microphone, no server, no phone. */
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CUES } from './hear-cues.ts'
import { phrases, proof, SCENARIOS } from './hear.ts'
import { Rise, useLean, useRise } from './reveal.tsx'
import { speech, strike } from './scenes/Bloom.tsx'
import { Stamp, Typed } from './Stamp.tsx'
import { plugIn, ring, thump } from './sounds.ts'
import { useData } from './store.ts'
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
  // The flower speaks: loud in the middle of a phrase, silent between two.
  const mouth = useRef({ playing: false, ringing: false, at: 0, since: 0 })
  mouth.current = { playing: player.playing, ringing, at: player.at, since: performance.now() }
  useEffect(() => {
    speech.level = () => {
      const m = mouth.current, t = performance.now() / 1000
      if (m.ringing) return Math.sin(t * 16) > 0 ? 0.55 : 0.15
      if (!m.playing) return 0
      const c = cues.find(([, end]) => m.at < end)
      return c && m.at >= c[0] ? 0.3 + 0.35 * Math.abs(Math.sin(t * 6.5)) + 0.3 * Math.abs(Math.sin(t * 15.3)) : 0
    }
    return () => void (speech.level = () => 0)
  }, [cues])
  useEffect(() => void (speech.from = now?.who === 'shop' && player.playing ? 'rim' : 'centre'), [now?.who, player.playing])
  const label = live ? 'Pause' : over ? 'Hear it again' : player.place > 0 ? 'Resume' : 'Hear the call'
  const play = useRef<HTMLButtonElement>(null)
  useLean(play, 0.18)
  const rows = useRise<HTMLDivElement>()
  return (
    <section id="hear" aria-labelledby="hear-t" className="h-hear">
      <span data-wire className="h-mark is-hear-in" />
      <div className="h-grid">
        <div className="h-hear-art"><div data-bloom="1,-0.12,0.32" /></div>
        <div className="h-hear-side">
          <Rise id="hear-t" className="h-t6" lines={['Hear it ask, so', 'you don’t have to.']} />
          <fieldset className="h-tabs">
            <legend className="sr-only">Pick a sample call</legend>
            {SCENARIOS.map((x) => <label key={x.id}><input type="radio" name="sample-call" checked={x.id === id} onChange={() => (hush(), hangUp(), setId(x.id))} /><span>{x.label}</span></label>)}
          </fieldset>
          <div className="h-play">
            <button ref={play} type="button" className={live ? 'is-live' : ''} onClick={() => (live ? (hush(), hangUp()) : (strike(), start()))}>
              <i aria-hidden>{live ? <Pause size={26} fill="currentColor" strokeWidth={0} /> : over ? <RotateCcw size={24} /> : <Play size={26} fill="currentColor" strokeWidth={0} />}</i><span>{label}</span>
            </button>
            <span className="tc-timer">{`${clock(player.at)} / ${clock(length)}`}</span>
          </div>
          <div className="h-caption" aria-live="off">
            {ringing ? <p className="is-quiet">{`Ringing ${s.shop}…`}</p>
              : now ? <><small>{now.who === 'shop' ? s.shop : 'trunkcall'}</small><p key={now.caption} className={now.who === 'shop' ? 'is-shop' : ''}>{now.caption}</p><p className="tc-english">{now.english}</p></>
              : <><small>A recorded sample with a made-up shop. No phone rings.</small><p className="is-quiet">{said[0]!.caption}</p></>}
          </div>
          <div ref={rows} className="h-answers" aria-live="polite">
            {s.questions.map((q) => {
              const a = s.answers.find((x) => x.id === q.id)!, words = cues[proof(s, a)]!, got = reached >= words[1] - 0.05
              return (
                <div key={`${s.id}${q.id}`} data-answer={q.id} className={`h-up ${got ? 'is-got' : ''}`}>
                  <span>{q.label}</span>
                  {got ? <button type="button" aria-label={`${a.value} Replay`} onClick={() => (hangUp(), player.play(words))}><strong><Typed text={a.value} on /></strong><Stamp sure fresh /></button> : <em>Waiting</em>}
                </div>
              )
            })}
          </div>
          {player.failed && <p role="alert">The recording did not load. Check your connection and try again.</p>}
          <a href="#/try" className="h-link">Now you be the shopkeeper</a>
        </div>
      </div>
      <span data-wire className="h-mark is-hear" />
    </section>
  )
}
