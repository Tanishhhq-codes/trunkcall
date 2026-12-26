import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Lang as CallLang } from '../shared/core.ts'
import { voiceOf } from '../shared/voices.ts'
import { current } from './store.ts'

export async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) }).catch(() => {
    throw new Error('No connection to the server.')
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Please try again.')
  return data as T
}

/** "device" is the free browser voice; "sarvam" is Bulbul and uses a little credit. */
export type Voice = 'device' | 'sarvam' | 'off'
/** How loud the microphone is right now, 0 to 1. The line on screen follows it. */
export const mic = { level: 0 }
function listen(stream: MediaStream) {
  const ctx = new AudioContext()
  const meter = ctx.createAnalyser()
  ctx.createMediaStreamSource(stream).connect(meter)
  const wave = new Float32Array(meter.fftSize)
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(wave)
    mic.level = Math.min(1, Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / wave.length) * 5)
  }, 50)
  return () => (clearInterval(timer), (mic.level = 0), void ctx.close())
}

let player: HTMLAudioElement | undefined
let stop = () => {}
const others = new Set<() => void>()
/** For players of their own, so that one hush silences everything. */
export const onHush = (stopIt: () => void) => (others.add(stopIt), () => void others.delete(stopIt))
export function hush() {
  others.forEach((f) => f())
  player?.pause()
  window.speechSynthesis?.cancel()
  stop()
}

/** What is being said right now, and how far it has got, so captions can follow the voice. */
let now = { text: '', at: 0 }
const watching = new Set<() => void>()
const spoken = (text: string, at: number) => ((now = { text, at }), watching.forEach((w) => w()))
export const useSpoken = () => useSyncExternalStore((w) => (watching.add(w), () => watching.delete(w)), () => now)

type Role = 'rova' | 'shop'
const HIS = /ravi|madhur|prabhat|hemant|rehaan|aarav|arjun|kunal/i
/** The best voice on this device. Hindi first for Hinglish, then Indian English. trunkcall and the shop never share one if there is a choice. */
async function pick(lang: CallLang, role: Role) {
  const synth = window.speechSynthesis
  if (!synth.getVoices().length) await Promise.race([new Promise((r) => synth.addEventListener('voiceschanged', r, { once: true })), new Promise((r) => setTimeout(r, 1500))])
  const all = synth.getVoices()
  const of = (l: string) => all.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(l))
  const from = [lang === 'en' ? of('en-in') : of('hi'), of('en-in'), of('hi'), of('en')].find((l) => l.length) ?? all
  const his = from.filter((v) => HIS.test(v.name)), hers = from.filter((v) => !HIS.test(v.name))
  return ((role === 'rova') !== voiceOf(current().settings.speaker).her ? his : hers)[0] ?? from[0]
}

/** Says one line and resolves when it is finished, whatever the browser does. */
export async function say(text: string, voice: Voice, lang: CallLang, role: Role = 'rova', recording?: string, tongue?: string): Promise<void> {
  hush()
  spoken(text, 0)
  const words = [...text.matchAll(/\S+/g)].map((m) => m.index + m[0].length)
  const pace = 72
  let began = Date.now(), heard = false
  // The cord and the captions move even where the browser reports no word timing.
  const beat = setInterval(() => {
    mic.level = 0.35 + Math.random() * 0.65
    if (!heard) spoken(text, words.find((w) => w * pace > Date.now() - began) ?? text.length)
  }, 110)
  const end = () => (clearInterval(beat), (mic.level = 0), spoken(text, text.length))
  const until = (ms: number) => new Promise<void>((r) => {
    const t = setTimeout(r, ms)
    stop = () => (clearTimeout(t), r())
  })
  try {
    if (voice === 'off' || (voice === 'device' && !window.speechSynthesis)) return await until(text.length * pace)
    if (voice === 'sarvam' || recording) {
      let cut = false
      stop = () => (cut = true)
      // If Bulbul is unreachable or over budget, the device voice takes over instead of silence.
      const src = recording ?? (await post<{ audio: string }>('speak', { text, lang: tongue ?? lang, voice: current().settings.speaker }).then((r) => `data:audio/mpeg;base64,${r.audio}`, () => ''))
      if (cut) return
      if (src) {
        const p = (player = new Audio(src))
        const over = new Promise<boolean>((r) => ((p.onended = () => r(true)), (p.onerror = () => r(false)), (stop = () => r(true))))
        p.ontimeupdate = () => p.duration && ((heard = true), spoken(text, words.find((w) => w / text.length > p.currentTime / p.duration) ?? text.length))
        began = Date.now()
        if (await p.play().then(() => over, () => false)) return
      }
      if (!window.speechSynthesis) return await until(text.length * pace)
    }
    const chosen = await pick(lang, role)
    const u = new SpeechSynthesisUtterance(text)
    if (chosen) u.voice = chosen
    u.lang = tongue ?? chosen?.lang ?? 'en-IN'
    if (tongue) u.voice = window.speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === tongue) ?? null
    u.pitch = role === 'rova' ? 0.95 : 1.05
    await new Promise<void>((done) => {
      const t = setTimeout(done, text.length * 130 + 4000)
      const fin = () => (clearTimeout(t), done())
      stop = fin
      u.onstart = () => (began = Date.now())
      u.onboundary = (e) => ((heard = true), spoken(text, e.charIndex + (e.charLength || 1)))
      u.onend = fin
      u.onerror = (e) => (e.error === 'canceled' || e.error === 'interrupted' ? fin() : (clearTimeout(t), void until(text.length * pace).then(done)))
      window.speechSynthesis.speak(u)
    })
  } finally {
    end()
  }
}

/** Records up to 29 s (the speech API limit is 30) and returns the transcript. With `auto` it stops by itself once you have spoken and gone quiet, and sends nothing if you never spoke. */
export function useRecorder(onText: (t: string) => void, onError: (m: string) => void, auto = false) {
  const [state, setState] = useState<'idle' | 'recording' | 'writing'>('idle')
  const rec = useRef<MediaRecorder | null>(null)
  const timer = useRef(0)
  const stopMeter = useRef(() => {})
  const wanted = useRef(0)
  const later = useRef({ onText, onError })
  later.current = { onText, onError }
  /** Stops listening and throws away what was heard. */
  const drop = () => {
    wanted.current++
    clearTimeout(timer.current)
    if (rec.current) rec.current.onstop = null
    if (rec.current?.state === 'recording') rec.current.stop()
    rec.current?.stream.getTracks().forEach((t) => t.stop())
    stopMeter.current()
  }
  const cancel = () => (drop(), setState('idle'))
  useEffect(() => drop, [])

  const toggle = async () => {
    if (state === 'writing') return
    if (state === 'recording') return rec.current?.stop()
    hush()
    const mine = ++wanted.current
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      return later.current.onError('I cannot use the microphone. Allow access, or type instead.')
    }
    // The call moved on while the browser was asking for permission.
    if (mine !== wanted.current) return stream.getTracks().forEach((t) => t.stop())
    const deaf = listen(stream)
    let open = true, spoke = !auto, floor = 1, loudAt = Date.now()
    const start = Date.now()
    // Speech is anything well above the quietest the room has been.
    const ear = auto ? setInterval(() => {
      const t = Date.now()
      if (t - start < 250) return
      floor = Math.min(floor * 1.004, Math.max(0.01, mic.level))
      if (mic.level > Math.max(0.07, floor * 2.5)) (spoke = true), (loudAt = t)
      if ((spoke && t - loudAt > 1300) || (!spoke && t - start > 9000)) r.state === 'recording' && r.stop()
    }, 60) : 0
    stopMeter.current = () => { if (open) (open = false), clearInterval(ear), deaf() }
    const chunks: Blob[] = []
    const r = new MediaRecorder(stream)
    r.ondataavailable = (e) => chunks.push(e.data)
    r.onstop = async () => {
      clearTimeout(timer.current)
      stopMeter.current()
      stream.getTracks().forEach((t) => t.stop())
      if (!spoke) return setState('idle')
      setState('writing')
      let heard = ''
      try {
        const url = await new Promise<string>((ok) => {
          const f = new FileReader()
          f.onload = () => ok(String(f.result))
          f.readAsDataURL(new Blob(chunks))
        })
        const { text } = await post<{ text: string }>('transcribe', { file: { data: url.split(',')[1], type: r.mimeType || 'audio/webm' } })
        if (mine !== wanted.current) return
        heard = text.trim()
        if (!heard) later.current.onError('I did not catch that. Try again, closer to the mic.')
      } catch (e) {
        if (mine !== wanted.current) return
        later.current.onError((e as Error).message)
      }
      setState('idle')
      if (heard) later.current.onText(heard)
    }
    r.start()
    rec.current = r
    setState('recording')
    timer.current = window.setTimeout(() => r.state === 'recording' && r.stop(), 29_000)
  }
  return { state, toggle, cancel }
}
