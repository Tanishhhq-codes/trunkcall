import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Heading } from '@astryxdesign/core/Heading'
import { Layout, LayoutContent } from '@astryxdesign/core/Layout'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Mascot } from './Elephant.tsx'
import { SiteFooter } from './Footer.tsx'
import { far as inUnits } from '../shared/money.ts'
import { load } from './pages.ts'
import { zone } from './store.ts'
import { hush } from './voice.ts'

/** The address after "#/" is the page, so Back and bookmarks work. The MCP page used to be called "connect". */
export const path = () => location.hash.replace(/^#\/?/, '').split('#')[0]!.replace(/^connect$/, 'mcp') || 'home'
/** "#/how#faq" opens the page, then scrolls to that part of it. */
const anchor = () => location.hash.replace(/^#\/?/, '').split('#')[1]
/** A new page opens at its top, or at the part the address names. */
const toAnchor = () => {
  const a = anchor()
  // "New call" goes to the box on the home page, ready to type in.
  if (a === 'ask') return void requestAnimationFrame(() => {
    const box = document.querySelector<HTMLElement>('#ask textarea')
    scrollTo(0, 0)
    box?.focus({ preventScroll: true })
    box?.scrollIntoView({ block: 'nearest' })
    box?.closest('form')?.animate([{ boxShadow: '0 0 0 0 rgb(255 185 31 / .9)' }, { boxShadow: '0 0 0 1.4rem rgb(255 185 31 / 0)' }], { duration: 900, iterations: 2, easing: 'ease-out' })
  })
  if (a) return void requestAnimationFrame(() => document.getElementById(a)?.scrollIntoView({ block: 'start' }))
  scrollTo(0, 0)
}
let shown = path()
export const homeInstead = () => (history.replaceState(null, '', '#/home'), (shown = 'home'))
// The browser says nothing when a link leads to where you already are, so take the reader back to the top, or to that part.
addEventListener('click', (e) => {
  const to = (e.target as Element | null)?.closest?.('a[href^="#/"]')?.getAttribute('href')
  if (to && to === location.hash) toAnchor()
})
/** A line of light at the top while a page is being fetched, so a slow connection never looks like a dead button. */
const turning = (on: boolean) => document.documentElement.classList.toggle('is-turning', on)
export const usePath = () =>
  useSyncExternalStore((changed) => {
    const go = () => {
      hush()
      const show = () => (flushSync(() => ((shown = path()), changed())), toAnchor())
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) void document.startViewTransition(show).ready.catch(() => {})
      else show()
    }
    const turn = () => {
      const to = path(), wait = load(to)
      if (!wait) return go()
      // A page that cannot be fetched usually means a newer version is out: open it afresh, on the same address.
      turning(true)
      wait.finally(() => turning(false)).then(() => path() === to && go(), () => path() === to && location.reload())
    }
    addEventListener('hashchange', turn)
    return () => removeEventListener('hashchange', turn)
  }, () => shown)
export const go = (to: string) => void (location.hash === `#/${to}` ? toAnchor() : (location.hash = `/${to}`))
export const newCall = () => go('home#ask')

export const Page = ({ title, sub, actions, width = 1080, children }: { title: string; sub?: string; actions?: ReactNode; width?: number; children: ReactNode }) => (
  <VStack gap={0} className="tc-page">
  <Layout height="auto" contentWidth={width} content={
    <LayoutContent padding={6}>
      <VStack gap={8} className="pt-6 pb-4">
        <HStack gap={4} vAlign="end" hAlign="between" wrap="wrap">
          <VStack gap={2}>
            <Heading level={1} type="display-2" wordBreak="break-word">{title}</Heading>
            {sub && <Text as="p" color="secondary" textWrap="pretty">{sub}</Text>}
          </VStack>
          {actions && <HStack gap={2} wrap="wrap">{actions}</HStack>}
        </HStack>
        {children}
      </VStack>
    </LayoutContent>
  } />
  <SiteFooter />
  </VStack>
)

export const Group = ({ title, count, children }: { title: string; count?: number; children: ReactNode }) => (
  <VStack gap={3}>
    <HStack gap={2} vAlign="center">
      <Heading level={2}>{title}</Heading>
      {count !== undefined && <Text color="secondary" hasTabularNumbers>{count}</Text>}
    </HStack>
    {children}
  </VStack>
)

/** Nothing to do, so the elephant sleeps. */
export const Nothing = ({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) => (
  <EmptyState icon={<Mascot asleep className="tc-nap" />} title={title} description={description} actions={actions} headingLevel={2} />
)

/** Redraws every half minute, so a call-back shows up at its time without a reload. */
export function useClock() {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])
}

export const far = (km: number) => inUnits(km, zone)
export const shortDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const dayName = (iso: string, today: string) => {
  const days = Math.round((Date.parse(iso) - Date.parse(today)) / 864e5)
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : days < 0 ? `${-days} days late` : shortDate(iso)
}
