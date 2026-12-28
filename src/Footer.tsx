import { useState } from 'react'
import { Logo } from './Logo.tsx'
import { Herd } from './scenes/Herd.tsx'
import { ring } from './sounds.ts'

const LINKS = [
  ['Use it', [['New call', '#/home'], ['Try it', '#/try'], ['Your calls', '#/requests'], ['People', '#/people'], ['Use it in Claude', '#/connect']]],
  ['Know it', [['How it works', '#/how'], ['What works today', '#/how#today'], ['Safety rules', '#/how#safety'], ['Questions', '#/how#faq'], ['Roadmap', '#/how#roadmap']]],
  ['Check it', [['Privacy', '#/privacy'], ['Terms', '#/terms'], ['GitHub', 'https://github.com/Tanishhhq-codes/trunkcall']]],
] as const

/** The same footer on every page: the herd walks home along the trunk line. */
export function SiteFooter() {
  const [call, setCall] = useState(0)
  return (
    <footer className="tc-footer">
      <Herd call={call} />
      <div className="tc-footer-top">
        <div className="tc-footer-about">
          <Logo />
          <p>An AI that phones shops and people for you, and brings back what they really said. A prototype.</p>
          <button type="button" className="tc-pill tc-glass" onClick={() => (ring(), setCall((n) => n + 1))}>Ring the herd</button>
        </div>
        {LINKS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>{links.map(([label, href]) => <li key={label}><a href={href} {...(href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>{label}</a></li>)}</ul>
          </nav>
        ))}
      </div>
      <p className="tc-footer-end">Shop data © Google, OpenStreetMap contributors</p>
    </footer>
  )
}
