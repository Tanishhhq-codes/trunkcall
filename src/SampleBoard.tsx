/** The sample call on a switchboard, with its recording and captions. It plays made-up data and has no way to reach a shop. */
import { Button } from '@astryxdesign/core/Button'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { recording, SCRIPTS } from './script.ts'
import { plugIn } from './sounds.ts'
import { Caption } from './Stage.tsx'
import { Switchboard, type Socket } from './Switchboard.tsx'
import { hush, say } from './voice.ts'

const SHOPS = Object.entries(SCRIPTS)
/** One frame per ring and per line: `line` is -1 while it rings. */
const FRAMES = SHOPS.flatMap(([, s], shop) => [{ shop, line: -1 }, ...s.lines.map((_, line) => ({ shop, line }))])
const END = FRAMES.length

/** `hushed` goes up each time something else wants the speaker. */
export function SampleBoard({ hushed, best }: { hushed: number; best?: string }) {
  const root = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [sound, setSound] = useState(false)
  const [seen, setSeen] = useState(false)
  const stopped = useRef(false)

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting), { threshold: 0.25 })
    io.observe(root.current!)
    return () => io.disconnect()
  }, [])
  // Silent captions start by themselves when in view, unless motion is reduced or someone has pressed pause.
  useEffect(() => {
    if (seen && !stopped.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(true)
  }, [seen])
  useEffect(() => {
    if (hushed) (stopped.current = true), setPlaying(false)
  }, [hushed])
  useEffect(() => {
    if (!playing || !seen || at >= END) return
    let live = true
    const next = () => live && setAt((n) => n + 1)
    const f = FRAMES[at]!
    const line = SHOPS[f.shop]![1].lines[f.line]
    if (line && sound) {
      void say(line.text, 'device', 'hinglish', line.who, recording(line)).then(next)
      return () => ((live = false), hush())
    }
    const t = setTimeout(next, line ? Math.max(2400, line.text.length * 38) : 1800)
    return () => ((live = false), clearTimeout(t))
  }, [at, playing, sound, seen])

  /** Dragging the cord to a shop plays that shop's call, with sound. */
  const plug = (id: string) => {
    hush()
    plugIn()
    stopped.current = false
    setSound(true)
    setAt(FRAMES.findIndex((f) => SHOPS[f.shop]![0] === id))
    setPlaying(true)
  }
  const done = at >= END
  const f = FRAMES[Math.min(at, END - 1)]!
  const [name, script] = SHOPS[f.shop]!
  const line = done ? undefined : script.lines[f.line]
  const sockets: Socket[] = SHOPS.map(([n, s], i) => ({
    id: n, name: n, best: done && n === best, note: done && n === best ? 'Best price' : undefined,
    state: done || i < f.shop ? (s.lines.length ? 'done' : 'missed') : i > f.shop ? 'idle' : f.line < 0 ? 'ringing' : 'answered',
  }))
  return (
    <div ref={root}>
      <VStack gap={4}>
        <Text type="label" color="accent">Sample call. Made-up shops, no phone rings. Drag the plug to any shop to hear it.</Text>
        <Switchboard sockets={sockets} active={done ? undefined : name} onPlug={plug} />
        <VStack gap={2} hAlign="center" className="tc-caption px-2" role="log" aria-live="polite">
          {line ? (
            <>
              <Text color={line.who === 'rova' ? 'accent' : 'secondary'}>{line.who === 'rova' ? 'trunkcall' : name}</Text>
              <Caption key={`${at}`} text={line.text} />
            </>
          ) : <Text as="p" type="large" color="secondary" justify="center">{done ? 'Calls finished. The answers are below.' : script.lines.length ? `Ringing ${name}…` : `${name} did not pick up.`}</Text>}
        </VStack>
        <HStack gap={2} hAlign="center" wrap="wrap">
          <Button label={playing && !done ? 'Pause' : 'Play'} icon={playing && !done ? <Pause size={16} /> : <Play size={16} />} onClick={() => { stopped.current = playing && !done; if (done) setAt(0); setPlaying(done || !playing) }} />
          <Button label={sound ? 'Sound on' : 'Sound off'} aria-pressed={sound} icon={sound ? <Volume2 size={16} /> : <VolumeX size={16} />} onClick={() => setSound(!sound)} />
          <Button label="Start again" variant="ghost" icon={<RotateCcw size={16} />} onClick={() => { hush(); setAt(0); stopped.current = false; setPlaying(true) }} />
        </HStack>
      </VStack>
    </div>
  )
}
