import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { IconButton } from '@astryxdesign/core/IconButton'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { nextLine, openingLine, type Found, type Job, type Line, type Shop } from '../shared/core.ts'
import { finish } from './caller.ts'
import { note, today, useData } from './store.ts'
import { Cord } from './Cord.tsx'
import { Transcript } from './Transcript.tsx'
import { hush, post, say, useRecorder } from './voice.ts'

/** "practice": you play the shop and trunkcall talks. "you": you rang them, and tell trunkcall what they said. */
export function Practice({ job, shop, mode, onClose }: { job: Job; shop: Shop; mode: 'practice' | 'you'; onClose: () => void }) {
  const { lang, voice, name } = useData().settings
  const opening = openingLine(job, lang, name)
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
      const now = await post<Found>('read', { what: job.what, questions: job.questions, lines: next, today: today() })
      const f: Found = { ...now, answer: { ...so?.answer, ...now.answer }, promise: now.promise ?? so?.promise ?? null }
      if (mode === 'you') return keep(next, f), onClose()
      const { line, more } = nextLine(job, f, turns)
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
    <Dialog isOpen onOpenChange={close} width={640} purpose="form">
      <Layout height="fill"
        header={<DialogHeader title={mode === 'you' ? `What did ${shop.name} say?` : shop.name} subtitle={mode === 'practice' ? (over ? 'Call ended' : 'Practice call. No phone rings. You answer as the shop.') : undefined} onOpenChange={close} />}
        content={
          <LayoutContent padding={4}>
            <VStack gap={5}>
              {mode === 'practice' ? (
                <>
                  <Cord sag={over ? 0.8 : 0.2} energy={busy ? 0.4 : 0} className="h-28" />
                  <Transcript lines={lines} shop={shop.name} />
                </>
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
            {over ? <HStack hAlign="end"><Button label="See the answers" variant="primary" onClick={close} /></HStack> : (
              <HStack gap={2} vAlign="center" wrap="wrap">
                <StackItem size="fill" className="min-w-40"><TextInput label="What the shop said" isLabelHidden value={reply} onChange={setReply} onEnter={() => void answer(reply)} placeholder={mode === 'you' ? '950 lagega, kal milegi, pickup nahi hai' : 'Answer as the shop'} /></StackItem>
                <IconButton label={rec.state === 'recording' ? 'Stop recording' : 'Speak'} variant="ghost" icon={rec.state === 'recording' ? <Square /> : <Mic />} isLoading={rec.state === 'writing'} onClick={rec.toggle} />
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
