/** The result, written straight on the paper: one line for each question, one column for each shop, and the best pick far larger than the rest. */
import { useState } from 'react'
import { show, type Job, type Shop } from '../shared/core.ts'
import { recording } from './sample.ts'
import { useRise } from './reveal.tsx'
import { Stamp } from './Stamp.tsx'
import { hush, say } from './voice.ts'

export function Ledger({ job, best }: { job: Job; best?: Shop }) {
  const [open, setOpen] = useState('')
  const box = useRise<HTMLDivElement>()
  const shops = [...job.shops].sort((a, b) => Number(b === best) - Number(a === best))
  return (
    <div ref={box} className="h-ledger">
      <div className="h-row is-head">
        <span />
        {shops.map((s) => <p key={s.id} className={`h-up ${s === best ? 'is-best' : ''}`}><strong>{s.name}</strong><span>{s === best ? 'Best pick' : s.status === 'answered' ? 'Answered' : 'No answer'}</span></p>)}
      </div>
      {job.questions.map((q) => {
        const said = shops.map((s) => {
          const f = s.answer[q.id], line = f && s.lines.find((l) => l.who === 'shop' && l.text.toLowerCase().includes(f.quote.toLowerCase()))
          return { s, f, line, key: `${s.id}${q.id}`, value: f ? show(f, q.kind, job.currency) : '' }
        })
        const now = said.find((x) => x.key === open)
        const at = now ? now.line!.text.toLowerCase().indexOf(now.f!.quote.toLowerCase()) : 0
        return (
          <div key={q.id} className="h-row">
            <h3 className="h-up">{q.label}</h3>
            {said.map(({ s, f, line, key, value }) => f && line ? (
              <button key={key} type="button" className={`h-up h-said ${s === best ? 'is-best' : ''}`} aria-expanded={open === key} aria-label={`${s.name}, ${q.label}: ${value}. Hear their words`} onClick={() => {
                const audio = recording(line)
                setOpen(open === key ? '' : key)
                if (open === key || !audio) hush()
                else void say(line.text, 'device', 'hinglish', 'shop', audio)
              }}>
                <small aria-hidden>{s.name.replace('Sample ', '')}</small><span>{value}</span>{s === best && <Stamp sure />}
              </button>
            ) : <span key={key} className="h-blank h-up"><span className="sr-only">Nothing filled in</span></span>)}
            <div className={`h-quote ${now ? 'is-open' : ''}`} aria-live="polite"><div>{now && <p>“{now.line!.text.slice(0, at)}<mark>{now.line!.text.slice(at, at + now.f!.quote.length)}</mark>{now.line!.text.slice(at + now.f!.quote.length)}”</p>}</div></div>
          </div>
        )
      })}
    </div>
  )
}
