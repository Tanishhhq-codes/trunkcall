/** Voices you can hear on the spot. Every clip is a recording that ships with the site: no server, no credit, and never two at once. */
import { useEffect, useRef, useState } from 'react'
import { VOICES } from '../shared/voices.ts'
import { speech } from './scenes/Bloom.tsx'
import { current } from './store.ts'
import { hush, onHush } from './voice.ts'

/** Rises and falls like someone talking. */
export const chatter = () => { const t = performance.now() / 1000; return 0.3 + 0.35 * Math.abs(Math.sin(t * 6.5)) + 0.3 * Math.abs(Math.sin(t * 15.3)) }

/** Plays one clip at a time and says which. If a flower is on the page, it speaks the words. */
export function useClip() {
  const [on, setOn] = useState('')
  const sound = useRef<HTMLAudioElement>(undefined)
  const quiet = () => { sound.current?.pause(); sound.current = undefined; setOn(''); speech.level = () => 0 }
  useEffect(() => { const off = onHush(quiet); return () => (off(), sound.current && quiet()) }, [])
  const play = (src: string) => {
    const same = on === src
    hush()
    if (same) return
    const a = (sound.current = new Audio(src))
    a.onended = quiet
    setOn(src)
    speech.from = 'centre'
    speech.level = () => (a.paused ? 0 : chatter())
    void a.play().catch(() => sound.current === a && quiet())
  }
  return { on, play }
}

const Bars = () => <i className="v-bars" aria-hidden><b /><b /><b /><b /><b /></i>

/** A few words you can listen to: small bars that move while it speaks. */
export function Hear({ src, label, stop = 'Stop' }: { src: string; label: string; stop?: string }) {
  const { on, play } = useClip()
  return <button type="button" className={`v-hear ${on ? 'is-on' : ''}`} onClick={() => play(src)}><Bars /><span>{on ? stop : label}</span></button>
}

/** The six Bulbul voices, by name. */
export function Voices() {
  const { on, play } = useClip()
  return (
    <ul className="v-names">
      {VOICES.map((v) => { const src = `/voice/meet-${v.id}.mp3`; return <li key={v.id}><button type="button" className={on === src ? 'is-on' : ''} aria-label={`${on === src ? 'Stop' : 'Hear'} ${v.name}`} onClick={() => play(src)}><strong>{v.name}</strong><small>{v.tone}</small><Bars /></button></li> })}
    </ul>
  )
}
/** The voice chosen in Settings or on Try it. */
export const chosenClip = () => `/voice/meet-${current().settings.speaker || 'simran'}.mp3`
