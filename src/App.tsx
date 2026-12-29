import { lazy, Suspense, useEffect, useState } from 'react'
import { isDue } from '../shared/core.ts'
import { work } from './caller.ts'
import { Home } from './Home.tsx'
import { Island } from './Island.tsx'
import { resumeMessages } from './messages.ts'
import { Requests } from './Requests.tsx'
import { pages } from './pages.ts'
import { today, useData } from './store.ts'
import { useClock, usePath } from './ui.tsx'
import { InkFilter } from './Stamp.tsx'

const Palette = lazy(() => import('./Palette.tsx'))

/** Reminders work while trunkcall is open in a tab. */
function useReminders() {
  const { tasks, settings } = useData()
  useEffect(() => {
    if (!settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return
    const check = () => {
      const day = today()
      const due = tasks.filter((t) => isDue(t, day))
      // Once a day for the list, and once more for each call-back when its time comes.
      const [on, ...told] = (localStorage.getItem('trunkcall.reminded') ?? '').split(',')
      const timed = due.filter((t) => t.at).map((t) => t.id)
      if (!due.length || (on === day && timed.every((x) => told.includes(x)))) return
      localStorage.setItem('trunkcall.reminded', [day, ...timed].join())
      try {
        new Notification(due.length === 1 ? due[0]!.title : `${due.length} follow-ups are due`, { body: due.slice(0, 4).map((t) => t.title).join('\n') })
      } catch {}
    }
    check()
    const timer = setInterval(check, 60_000)
    return () => clearInterval(timer)
  }, [tasks, settings.notify])
}

export default function App() {
  const d = useData()
  const [page = 'home', rest = ''] = usePath().split(/\/(.*)/s)
  const [search, setSearch] = useState(false)
  const [searched, setSearched] = useState(false)
  if (search && !searched) setSearched(true)
  useReminders()
  useClock()
  useEffect(() => {
    work()
    resumeMessages()
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') e.preventDefault(), setSearch(true)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])
  const job = page === 'requests' && d.jobs.find((j) => j.id === rest)
  const message = page === 'people' && d.messages.find((m) => m.id === rest)
  const title = job ? job.what : ({ try: 'Try it', requests: 'Your calls', people: 'People', followups: 'Follow-ups', memory: 'Memory', settings: 'Settings', how: 'How it works', mcp: 'MCP: use it from Claude, Codex or Cursor', privacy: 'Privacy', terms: 'Terms of use' } as Record<string, string>)[page]
  useEffect(() => void (document.title = title ? `${title} | trunkcall` : 'trunkcall: the AI that makes your phone calls for you'), [title])
  const { TryLine, TryStart } = pages.try ?? {}, { People, MessageView } = pages.people ?? {}, { Memory } = pages.memory ?? {}, { Settings } = pages.settings ?? {}, { HowItWorks, Privacy, Terms, NotFound } = pages.learn ?? {}, { Mcp } = pages.mcp ?? {}, { JobView } = pages.job ?? {}, { FollowUps } = pages.followups ?? {}
  const lost = NotFound && <NotFound />
  return (
    <>
      <a href="#main" className="tc-skip" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>Skip to content</a>
      <Island onSearch={() => setSearch(true)} />
      <main id="main" tabIndex={-1}>
        {job ? JobView && <JobView key={job.id} j={job} />
          : page === 'try' ? (rest ? TryLine && <TryLine key={rest} id={rest} /> : TryStart && <TryStart />)
          : page === 'requests' ? (rest ? lost : <Requests />)
          : page === 'people' ? (message ? MessageView && <MessageView key={message.id} m={message} /> : rest ? lost : People && <People />)
          : page === 'followups' ? FollowUps && <FollowUps />
          : page === 'memory' ? Memory && <Memory />
          : page === 'settings' ? Settings && <Settings />
          : page === 'how' ? HowItWorks && <HowItWorks />
          : page === 'mcp' ? (rest ? lost : Mcp && <Mcp />)
          : page === 'privacy' ? Privacy && <Privacy />
          : page === 'terms' ? Terms && <Terms />
          : page === 'home' ? <Home /> : lost}
      </main>
      <InkFilter />
      {searched && <Suspense><Palette isOpen={search} onOpenChange={setSearch} /></Suspense>}
    </>
  )
}
