import { Layout, LayoutContent } from '@astryxdesign/core/Layout'
import { List } from '@astryxdesign/core/List'
import { VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { useState } from 'react'
import { briefing, isDue } from '../shared/core.ts'
import { Composer } from './Composer.tsx'
import { TaskRow } from './FollowUps.tsx'
import { SiteFooter } from './Footer.tsx'
import { Hero, Pitch } from './Pitch.tsx'
import { JobRow } from './Requests.tsx'
import { sampleJob } from './sample.ts'
import { addJob, today, useData } from './store.ts'
import { go, Group } from './ui.tsx'

export const openSample = () => {
  const j = sampleJob()
  addJob(j)
  go(`requests/${j.id}`)
}

export function Home() {
  const d = useData()
  const [busy, setBusy] = useState(false)
  const day = today()
  const due = d.tasks.filter((t) => isDue(t, day))
  const open = d.jobs.filter((j) => !j.chosen).slice(0, 4)
  const brief = briefing(d, day)
  return (
    <VStack gap={0} className="min-h-full">
    <Layout height="auto" content={
      <LayoutContent padding={0}>
        <VStack gap={8} className="pb-4">
          <Hero busy={busy} sample={openSample}><Composer onBusy={setBusy} /></Hero>
          {(due.length > 0 || open.length > 0) && (
            <VStack gap={8} className="mx-auto w-full max-w-3xl px-6">
              {brief && <Text as="p" type="large">{brief}</Text>}
              {due.length > 0 && <Group title="Due now" count={due.length}><List hasDividers>{due.map((t) => <TaskRow key={t.id} t={t} />)}</List></Group>}
              {open.length > 0 && <Group title="Open requests"><List hasDividers>{open.map((j) => <JobRow key={j.id} j={j} />)}</List></Group>}
            </VStack>
          )}
          <Pitch sample={openSample} />
        </VStack>
      </LayoutContent>
    } />
    <SiteFooter />
    </VStack>
  )
}
