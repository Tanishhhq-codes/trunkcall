import { CommandPalette } from '@astryxdesign/core/CommandPalette'
import { createStaticSource } from '@astryxdesign/core/Typeahead'
import { useEffect, useMemo, useState } from 'react'
import { isDue } from '../shared/core.ts'
import { work } from './caller.ts'
import { FollowUps } from './FollowUps.tsx'
import { Home } from './Home.tsx'
import { Island } from './Island.tsx'
import { HowItWorks, NotFound, Privacy, Terms } from './Learn.tsx'
import { JobView } from './Job.tsx'
import { Memory } from './Memory.tsx'
import { MessageView, People } from './People.tsx'
import { resumeMessages } from './messages.ts'
import { Requests } from './Requests.tsx'
import { Settings } from './Settings.tsx'
import { TryLine, TryStart } from './Try.tsx'
import { today, useData } from './store.ts'
import { go, useClock, usePath } from './ui.tsx'
import { InkFilter } from './Stamp.tsx'

const PLACES = [['home', 'New call'], ['try', 'Try it'], ['requests', 'Calls'], ['people', 'People'], ['followups', 'Follow-ups'], ['memory', 'Memory'], ['how', 'How it works']] as const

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
  const source = useMemo(() => createStaticSource([
    ...PLACES.map(([id, label]) => ({ id, label })), { id: 'settings', label: 'Settings' }, { id: 'privacy', label: 'Privacy' }, { id: 'terms', label: 'Terms of use' },
    ...d.jobs.map((j) => ({ id: `requests/${j.id}`, label: j.place ? `${j.what}, ${j.place}` : j.what })),
  ]), [d.jobs])
  const job = page === 'requests' && d.jobs.find((j) => j.id === rest)
  const message = page === 'people' && d.messages.find((m) => m.id === rest)
  const title = job ? job.what : ({ try: 'Try it', requests: 'Requests', people: 'People', followups: 'Follow-ups', memory: 'Memory', settings: 'Settings', how: 'How it works', privacy: 'Privacy', terms: 'Terms of use' } as Record<string, string>)[page]
  useEffect(() => void (document.title = title ? `${title} | trunkcall` : 'trunkcall: the AI that makes your phone calls for you'), [title])
  return (
    <>
      <a href="#main" className="tc-skip" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>Skip to content</a>
      <Island onSearch={() => setSearch(true)} />
      <main id="main" tabIndex={-1}>
        {job ? <JobView key={job.id} j={job} /> : page === 'try' ? (rest ? <TryLine key={rest} id={rest} /> : <TryStart />) : page === 'requests' ? (rest ? <NotFound /> : <Requests />) : page === 'people' ? (message ? <MessageView key={message.id} m={message} /> : rest ? <NotFound /> : <People />) : page === 'followups' ? <FollowUps /> : page === 'memory' ? <Memory /> : page === 'settings' ? <Settings /> : page === 'how' ? <HowItWorks /> : page === 'privacy' ? <Privacy /> : page === 'terms' ? <Terms /> : page === 'home' ? <Home /> : <NotFound />}
      </main>
      <InkFilter />
      <CommandPalette isOpen={search} onOpenChange={setSearch} searchSource={source} label="Search trunkcall" onValueChange={(to) => (setSearch(false), go(to))} />
    </>
  )
}
