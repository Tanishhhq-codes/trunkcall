import './globals.css'
import { Theme } from '@astryxdesign/core/theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { defaultThemeSlug, themes } from './astryx-themes'

// trunkcall is dark only: the brand is a yellow cord on black.
const Root = () => <Theme theme={themes[defaultThemeSlug]} mode="dark"><App /></Theme>
createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)
