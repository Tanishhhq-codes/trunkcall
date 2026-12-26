import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { show, type Job, type Shop } from '../shared/core.ts'
import { Paper } from './Paper.tsx'
import { SlipRow } from './Slip.tsx'
import { Stamp } from './Stamp.tsx'
import { useData } from './store.ts'
import { Transcript } from './Transcript.tsx'
import { useConversation } from './useConversation.ts'
import { useRecorder } from './voice.ts'

/** Things shopkeepers really say, to try it with. None of these needs the AI. */
const TRY = { hinglish: ['Robot ho kya?', 'Kitne piece chahiye?', 'Ek minute, dekhta hoon', 'Order kar doon?'], en: ['Are you a robot?', 'How many do you need?', 'One minute, let me check', 'Shall I book it?'] }

/** "practice": you play the shop and trunkcall talks. "you": you rang them, and tell trunkcall what they said. */
export function Practice({ job, shop, mode, onClose }: { job: Job; shop: Shop; mode: 'practice' | 'you'; onClose: () => void }) {
  const { lang } = useData().settings
  const { lines, so, over, busy, turns, error, setError, answer: send, hangUp } = useConversation(job, shop, mode)
  const [reply, setReply] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => void end.current?.scrollIntoView({ block: 'end' }), [lines.length])
  const answer = async (text: string) => {
    if (!text.trim() || busy) return
    setReply('')
    if (!(await send(text))) setReply(text)
    else if (mode === 'you') onClose()
  }
  const rec = useRecorder(answer, setError)
  const close = () => {
    hangUp()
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
