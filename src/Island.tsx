/** The only navigation: one quiet line at the top. It steps aside as you read down, comes back as you scroll up, and opens to the whole screen for everything else. */
import { Volume2, VolumeX, Search } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { isDue } from '../shared/core.ts'
import { Mark } from './Logo.tsx'
import { onScroll } from './reveal.tsx'
import { setSettings, today, useData } from './store.ts'
import { usePath } from './ui.tsx'
import { hush } from './voice.ts'

const MAIN = [['try', 'Try it'], ['requests', 'Calls'], ['mcp', 'MCP'], ['how', 'How it works']] as const
const MORE = [['home#ask', 'New call'], ['people', 'People'], ['followups', 'Follow-ups'], ['memory', 'Memory'], ['settings', 'Settings']] as const

export function Island({ onSearch }: { onSearch: () => void }) {
  const d = useData()
  const page = usePath().split('/')[0]
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLElement>(null)
  useEffect(() => setOpen(false), [page])
  useEffect(() => {
    if (!open) return
    const main = document.getElementById('main')!
    main.inert = true
    document.documentElement.classList.add('is-menu')
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (setOpen(false), box.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus())
    addEventListener('keydown', esc)
    return () => ((main.inert = false), document.documentElement.classList.remove('is-menu'), removeEventListener('keydown', esc))
  }, [open])
  useEffect(() => {
    let was = scrollY
    return onScroll(() => {
      const el = box.current!, y = scrollY
      if (Math.abs(y - was) > 6 || y < 80) (el.classList.toggle('is-away', y > was && y > 160 && !el.contains(document.activeElement)), (was = y))
      el.classList.toggle('is-set', y > 40)
      // Ink on the paper part of the page, cream on the rest.
      const paper = document.querySelector('[data-cover]')?.getBoundingClientRect()
      el.classList.toggle('is-ink', !!paper && paper.top < 36 && paper.bottom > 36)
    })
  }, [page])
  const calling = d.jobs.flatMap((j) => j.shops).filter((s) => s.status === 'calling').length
  const due = d.tasks.filter((t) => isDue(t, today())).length
  const quiet = d.settings.voice === 'off'
  const here = (id: string) => (page === id ? 'page' as const : undefined)
  const all = [...MAIN, ...MORE]
  return (
    <header ref={box} className={`tc-bar-top ${open ? 'is-open' : ''}`}>
      <nav aria-label="Main">
        <div className="tc-bar-line">
          <a href="#/home" aria-label="trunkcall, home" className="tc-bar-home" onClick={() => setOpen(false)}><Mark /><span>trunkcall</span></a>
          {calling > 0 && <a href="#/requests" className="tc-bar-live" role="status"><i aria-hidden><b /><b /><b /><b /></i>{`On ${calling} ${calling === 1 ? 'call' : 'calls'}`}</a>}
          <span className="tc-bar-links">{MAIN.map(([id, label]) => <a key={id} href={`#/${id}`} aria-current={here(id)} data-text={label}>{label}</a>)}</span>
          <button type="button" aria-expanded={open} aria-controls="tc-more" aria-label={open ? 'Close menu' : due ? `Menu, ${due} due` : 'Menu'} onClick={() => setOpen(!open)}><i aria-hidden /><i aria-hidden />{due > 0 && !open && <span className="tc-dot" aria-hidden />}</button>
        </div>
        <div id="tc-more" className="tc-menu" inert={!open}>
          <ul>
            {all.map(([id, label], i) => <li key={id} style={{ '--i': i } as CSSProperties}><a href={`#/${id}`} aria-current={here(id)} onClick={() => setOpen(false)}>{label}{id === 'followups' && due > 0 && <small>{due}</small>}</a></li>)}
          </ul>
          <p>
            <button type="button" onClick={() => (setOpen(false), onSearch())}><Search size={18} />Search</button>
            <button type="button" onClick={() => (hush(), setSettings({ voice: quiet ? 'sarvam' : 'off' }))}>{quiet ? <VolumeX size={18} /> : <Volume2 size={18} />}{quiet ? 'Sound is off' : 'Sound is on'}</button>
          </p>
        </div>
      </nav>
    </header>
  )
}
