import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { ArrowUp, Mic, Square } from 'lucide-react'
import { useState } from 'react'
import { instruct } from './agent.ts'
import { addJob, newJob } from './store.ts'
import { go } from './ui.tsx'
import { useRecorder } from './voice.ts'

const IDEAS = ['1TB SSD under ₹6,000 in Jaipur', 'Kal dentist ka appointment', 'Call Mom, I’ll be late']

/** One sentence, spoken or typed. Speaking sends it by itself: nothing is dialled until you approve it on the next page. */
export function Composer() {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (v: string) => {
    if (!v.trim() || busy) return
    setText(v)
    setBusy(true)
    setError('')
    try {
      go(await instruct(v.trim().slice(0, 600)))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  const rec = useRecorder((t) => void run(text ? `${text} ${t}` : t), setError, true)
  const on = rec.state === 'recording'
  return (
    <div className="tc-ask" id="ask">
      <form className={`tc-glass ${on ? 'is-on' : ''}`} onSubmit={(e) => (e.preventDefault(), void run(text))}>
        <textarea aria-label="What do you need, and where?" rows={2} value={text} disabled={busy} placeholder={busy ? 'On it…' : on ? 'Listening. Stop talking and I’ll start.' : rec.state === 'writing' ? 'Writing that down…' : 'What do you need, and where?'}
          onChange={(e) => (setText(e.target.value), setError(''))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) e.preventDefault(), void run(text) }} />
        <button type="button" className="tc-round" aria-label={on ? 'Stop recording' : 'Speak'} disabled={busy || rec.state === 'writing'} onClick={rec.toggle}>{on ? <Square size={18} /> : <Mic size={20} />}</button>
        <button type="submit" className="tc-round is-main" aria-label="Set up the calls" disabled={busy || !text.trim()}><ArrowUp size={20} /></button>
      </form>
      {error ? <><Banner role="alert" status="error" title={error} />{text.trim() && <Button size="sm" label="Set it up without AI" onClick={() => { const j = newJob({ what: text.trim().slice(0, 100) }); addJob(j); go(`requests/${j.id}`) }} />}</>
        : <div className="tc-ideas">{IDEAS.map((x) => <button key={x} type="button" disabled={busy} onClick={(e) => { setText(x); e.currentTarget.closest('.tc-ask')?.querySelector('textarea')?.focus() }}>{x}</button>)}</div>}
    </div>
  )
}
