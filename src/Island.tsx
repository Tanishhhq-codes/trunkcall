/** The only navigation: a small glass island at the top. It says what is happening right now, and opens for everything else. */
import { Menu, Search, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { isDue } from '../shared/core.ts'
import { Mark } from './Logo.tsx'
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
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (setOpen(false), box.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus())
    addEventListener('pointerdown', away)
    addEventListener('keydown', esc)
    return () => (removeEventListener('pointerdown', away), removeEventListener('keydown', esc))
  }, [open])
  const calling = d.jobs.flatMap((j) => j.shops).filter((s) => s.status === 'calling').length
  const due = d.tasks.filter((t) => isDue(t, today())).length
  const quiet = d.settings.voice === 'off'
  const here = (id: string) => (page === id ? 'page' as const : undefined)
  return (
    <header ref={box} className={`tc-island tc-glass ${open ? 'is-open' : ''}`}>
      <nav aria-label="Main">
        <div className="tc-island-bar">
          <a href="#/home" aria-label="trunkcall, home" className="tc-island-home"><Mark /></a>
          {calling > 0
            ? <a href="#/requests" className="tc-island-live" role="status"><i aria-hidden><b /><b /><b /><b /></i>{`On ${calling} ${calling === 1 ? 'call' : 'calls'}`}</a>
            : MAIN.map(([id, label]) => <a key={id} href={`#/${id}`} aria-current={here(id)}>{label}</a>)}
          <button type="button" aria-expanded={open} aria-controls="tc-more" aria-label={open ? 'Close menu' : due ? `Menu, ${due} due` : 'Menu'} onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}{due > 0 && !open && <span className="tc-dot" aria-hidden />}</button>
        </div>
        <div id="tc-more" className="tc-island-more" inert={!open}>
          <div>
            {/* The bar's own links are here only when the bar has no room for them. */}
            {[...MORE, ...(calling ? MAIN : MAIN.slice(3))].map(([id, label]) => <a key={id} href={`#/${id}`} className={id === 'how' && !calling ? 'tc-narrow' : ''} aria-current={here(id)} onClick={() => setOpen(false)}>{label}{id === 'followups' && due > 0 && <small>{due}</small>}</a>)}
            <button type="button" onClick={() => (setOpen(false), onSearch())}><Search size={16} />Search</button>
            <button type="button" onClick={() => (hush(), setSettings({ voice: quiet ? 'sarvam' : 'off' }))}>{quiet ? <VolumeX size={16} /> : <Volume2 size={16} />}{quiet ? 'Sound is off' : 'Sound is on'}</button>
          </div>
        </div>
      </nav>
    </header>
  )
}
