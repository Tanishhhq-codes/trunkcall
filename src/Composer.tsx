import { ChatComposer } from '@astryxdesign/core/Chat'
import { IconButton } from '@astryxdesign/core/IconButton'
import { Mic, Square } from 'lucide-react'
import { useState } from 'react'
import { instruct } from './agent.ts'
import { addJob, newJob } from './store.ts'
import { Button } from '@astryxdesign/core/Button'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { go } from './ui.tsx'
import { useRecorder } from './voice.ts'

const TRY = ['1TB SSD, ₹6,000 tak, Meerut', 'Bike servicing ka price, Meerut', 'Dentist in Jaipur, kal']

export function Composer({ onBusy }: { onBusy: (busy: boolean) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rec = useRecorder((t) => setText((v) => (v ? `${v} ${t}` : t)), setError)
  const run = async (v: string) => {
    if (!v.trim() || busy) return
    setBusy(true)
    onBusy(true)
    setError('')
    try {
      go(await instruct(v.trim().slice(0, 600)))
    } catch (e) {
      setText(v)
      setError((e as Error).message)
      setBusy(false)
      onBusy(false)
    }
  }
  return (
    <VStack gap={3}>
      <ChatComposer
        value={text}
        onChange={(v) => (setText(v), setError(''))}
        onSubmit={(v) => void run(v)}
        placeholder={busy ? 'On it…' : rec.state === 'recording' ? 'Listening…' : rec.state === 'writing' ? 'Writing that down…' : 'What do you need, and where?'}
        isDisabled={busy}
        status={error ? { type: 'error', message: error } : undefined}
        sendActions={<IconButton variant="ghost" label={rec.state === 'recording' ? 'Stop recording' : 'Speak'} icon={rec.state === 'recording' ? <Square /> : <Mic />} isLoading={rec.state === 'writing'} onClick={rec.toggle} />}
      />
      {error && text.trim() && <HStack><Button size="sm" label="Set it up without AI" onClick={() => { const j = newJob({ what: text.trim().slice(0, 100) }); addJob(j); go(`requests/${j.id}`) }} /></HStack>}
      {!text && !busy && <HStack gap={2} wrap="wrap">{TRY.map((x) => <Button key={x} size="sm" label={x} onClick={() => setText(x)} />)}</HStack>}
    </VStack>
  )
}
