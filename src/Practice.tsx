import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { nextLine, openingLine, show, type Found, type Job, type Line, type Shop } from '../shared/core.ts'
import { goodbye, talk } from '../shared/talk.ts'
import { finish } from './caller.ts'
import { Paper } from './Paper.tsx'
import { SlipRow } from './Slip.tsx'
import { Stamp } from './Stamp.tsx'
import { note, today, useData } from './store.ts'
import { Transcript } from './Transcript.tsx'
import { hush, post, say, useRecorder } from './voice.ts'

/** Things shopkeepers really say, to try it with. None of these needs the AI. */
const TRY = { hinglish: ['Robot ho kya?', 'Kitne piece chahiye?', 'Ek minute, dekhta hoon', 'Order kar doon?'], en: ['Are you a robot?', 'How many do you need?', 'One minute, let me check', 'Shall I book it?'] }

/** "practice": you play the shop and trunkcall talks. "you": you rang them, and tell trunkcall what they said. */
export function Practice({ job, shop, mode, onClose }: { job: Job; shop: Shop; mode: 'practice' | 'you'; onClose: () => void }) {
  const { lang, voice, name } = useData().settings
  const opening = openingLine(job, lang, name, shop.name.replace(/ \(you\)$/, ''))
  const [lines, setLines] = useState<Line[]>([{ who: 'rova', text: opening }])
  const [so, setSo] = useState<Found>()
  const [over, setOver] = useState(false)
  const [turns, setTurns] = useState(0)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const began = useRef(Date.now())
  const spoke = useRef(false)
  const end = useRef<HTMLDivElement>(null)
  const speak = (text: string, l = lang) => void say(text, voice, l).catch((e) => setError((e as Error).message))
  useEffect(() => {
    if (mode === 'practice' && !spoke.current) (spoke.current = true), note(`Approved a practice call with ${shop.name}`), speak(opening)
  }, [])
  useEffect(() => void end.current?.scrollIntoView({ block: 'end' }), [lines.length])

  const keep = (all: Line[], f: Found) => finish(job, shop, all, f, { mode, seconds: mode === 'practice' ? Math.round((Date.now() - began.current) / 1000) : undefined, callId: undefined })
  const answer = async (text: string) => {
    if (!text.trim() || busy) return
    setBusy(true)
    setError('')
    hush()
    const next: Line[] = [...lines, { who: 'shop', text: text.trim() }]
    setLines(next)
    setReply('')
    try {
      // Hellos, "who is this?", "hold on" and a plain yes or no are answered here, at once, with no AI and no credit.
      const quick = mode === 'practice' && next.length < 40 ? talk({ what: job.what, questions: job.questions, name, answer: so?.answer ?? {}, lang: so?.lang ?? lang }, next) : null
      if (quick) {
        const f: Found = { answer: quick.answer, outcome: quick.outcome, promise: so?.promise ?? null, say: quick.line, lang: quick.lang }
        const all: Line[] = [...next, { who: 'rova', text: quick.line }]
        // A person takes a moment before replying.
        await new Promise((r) => setTimeout(r, 450))
        setLines(all)
        setSo(f)
        if (!quick.more) setOver(true), keep(all, f)
        speak(quick.line, quick.lang)
        return setBusy(false)
      }
      const now = await post<Found>('read', { currency: job.currency, what: job.what, questions: job.questions, lines: next, today: today() })
      const f: Found = { ...now, answer: { ...so?.answer, ...now.answer }, promise: now.promise ?? so?.promise ?? null }
      if (mode === 'you') return keep(next, f), onClose()
      const { line: plain, more } = nextLine(job, f, turns)
      const done = !more && !f.asked && f.outcome === 'answered' && job.questions.every((q) => f.answer[q.id]?.by === 'shop')
      const line = done ? goodbye(f.lang) : plain
      const all: Line[] = [...next, { who: 'rova', text: line }]
      setLines(all)
      setSo(f)
      setTurns(turns + 1)
      if (!more) setOver(true), keep(all, f)
      speak(line, f.lang)
    } catch (e) {
      setReply(text)
      setError((e as Error).message)
      setLines(lines)
    }
    setBusy(false)
  }
  const rec = useRecorder(answer, setError)
  const close = () => {
    hush()
    if (!over && so) keep(lines, so)
    onClose()
  }
  return (
    <Dialog isOpen onOpenChange={close} width={mode === 'practice' ? 880 : 640} purpose="form">
      <Layout height="fill"
        header={<DialogHeader title={mode === 'you' ? `What did ${shop.name} say?` : shop.name} subtitle={mode === 'practice' ? (over ? 'Call ended' : 'Practice call. No phone rings. You answer as the shop.') : undefined} onOpenChange={close} />}
        content={
          <LayoutContent padding={4}>
            <VStack gap={5}>
              {mode === 'practice' ? (
                <section aria-label="Practice call" className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
                  {/* On a phone the slip shrinks to a strip that stays in view above the talk. */}
                  <Paper className="tc-strip sticky -top-4 z-1 md:hidden" aria-live="polite">
                    <HStack gap={3} wrap="wrap">
                      {job.questions.map((q) => {
                        const f = so?.answer[q.id]
                        return <HStack key={q.id} gap={1.5} vAlign="center"><Text type="supporting" color="secondary">{q.label}</Text><Text weight="bold">{f ? show(f, q.kind, job.currency) : '…'}</Text>{f && <Stamp sure={f.by === 'shop'} fresh />}</HStack>
                      })}
                    </HStack>
                  </Paper>
                  <VStack gap={4}>
                    <Transcript lines={lines} shop={shop.name} />
                    {busy && <Text color="secondary" role="status">trunkcall is thinking…</Text>}
                  </VStack>
                  <Paper className="max-md:hidden" aria-live="polite">
                    <Text weight="bold">What it has written down</Text>
                    {job.questions.map((q) => {
                      const f = so?.answer[q.id]
                      return <SlipRow key={`${q.id}${f ? f.quote : ''}`} label={q.label} value={f && show(f, q.kind, job.currency)} words={f && `“${f.quote}”`} sure={f && f.by === 'shop'} fresh />
                    })}
                  </Paper>
                </section>
              ) : (
                <>
                  <Text as="p">{`Ask about ${job.questions.map((q) => q.label.toLowerCase()).join(', ')}. Then type or say their answer in their own words.`}</Text>
                  {shop.phone && <HStack><Button label={`Call ${shop.phone}`} href={`tel:${shop.phone.replace(/[^\d+]/g, '')}`} /></HStack>}
                </>
              )}
              {error && <Banner status="error" title={error} />}
              <VStack ref={end} />
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            {mode === 'practice' && !over && turns === 0 && !reply && <HStack gap={2} vAlign="center" wrap="wrap" className="pb-3"><Text type="supporting" color="secondary">Try to trip it up:</Text>{TRY[lang].map((t) => <Button key={t} size="sm" label={t} isDisabled={busy} onClick={() => void answer(t)} />)}</HStack>}
            {over ? <HStack hAlign="end"><Button label="See the answers" variant="primary" onClick={close} /></HStack> : (
              <HStack gap={2} vAlign="end" wrap="wrap">
                <StackItem size="fill" className="min-w-40"><TextInput label="What the shop said" value={reply} onChange={setReply} onEnter={() => void answer(reply)} placeholder={mode === 'you' ? lang === 'en' ? 'It is 45 in total, ready tomorrow, no pickup' : '950 lagega, kal milegi, pickup nahi hai' : 'Answer as the shop'} /></StackItem>
                <Button label={rec.state === 'recording' ? 'Stop recording' : 'Speak'} icon={rec.state === 'recording' ? <Square size={16} /> : <Mic size={16} />} isLoading={rec.state === 'writing'} onClick={rec.toggle} />
                <Button label={mode === 'you' ? 'Save answer' : 'Reply'} variant="primary" isLoading={busy} isDisabled={!reply.trim()} onClick={() => void answer(reply)} />
                {mode === 'practice' && <Button label="End call" variant="ghost" onClick={close} />}
              </HStack>
            )}
          </LayoutFooter>
        }
      />
    </Dialog>
  )
}
