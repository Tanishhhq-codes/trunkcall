/** Hear each voice, then choose one. The same list is inside the phone and in Settings. */
import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { VOICES, voiceOf } from '../shared/voices.ts'
import { chatter } from './Hear.tsx'
import { speech } from './scenes/Bloom.tsx'
import { setSettings, useData } from './store.ts'
import { hush, onHush } from './voice.ts'

export function VoicePicker() {
  const chosen = voiceOf(useData().settings.speaker).id
  const [playing, setPlaying] = useState('')
  const sound = useRef<HTMLAudioElement>(undefined)
  useEffect(() => {
    const off = onHush(() => (sound.current?.pause(), setPlaying('')))
    return () => { off(); if (sound.current) { sound.current.pause(); speech.level = () => 0 } }
  }, [])
  const hear = (id: string) => {
    const same = playing === id
    hush()
    if (same) return
    const a = (sound.current = new Audio(`/voice/meet-${id}.mp3`))
    a.onended = () => setPlaying('')
    setPlaying(id)
    speech.from = 'centre'
    speech.level = () => (a.paused ? 0 : chatter())
    void a.play().catch(() => setPlaying(''))
  }
  return (
    <fieldset className="tc-voices">
      <legend className="sr-only">Voice</legend>
      {VOICES.map((v) => (
        <div key={v.id} className={`tc-voice ${playing === v.id ? 'is-on' : ''}`}>
          <label><input type="radio" name="speaker" checked={chosen === v.id} onChange={() => setSettings({ speaker: v.id })} /><span><strong>{v.name}</strong><small>{`${v.her ? 'Female' : 'Male'}. ${v.tone}`}</small></span></label>
          <button type="button" aria-label={playing === v.id ? `Stop ${v.name}` : `Hear ${v.name}`} onClick={() => hear(v.id)}>{playing === v.id ? <Pause size={17} /> : <Play size={17} />}</button>
        </div>
      ))}
    </fieldset>
  )
}
