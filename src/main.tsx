import './globals.css'
import './home.css'
import './pages.css'
import { Analytics } from '@vercel/analytics/react'
import { Theme } from '@astryxdesign/core/theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { defaultThemeSlug, themes } from './astryx-themes'
import { load, loadRest } from './pages.ts'
import { homeInstead, path } from './ui.tsx'

// trunkcall is dark only: a telephone exchange at night.
// The part after # can be a private call link, so it never leaves the browser.
const count = <Analytics beforeSend={(e) => ({ ...e, url: e.url.split('#')[0] })} />
const Root = () => <Theme theme={themes[defaultThemeSlug]} mode="dark"><App />{count}</Theme>
const start = () => void createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)
// Not a top-level await: the page's file imports from this one, so each would wait for the other.
const first = load(path())
// If its file cannot be fetched, home is better than nothing.
first ? void first.then(start, () => (homeInstead(), start())) : start()
setTimeout(loadRest, 2500)
