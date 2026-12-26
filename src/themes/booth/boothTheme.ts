import { defineTheme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral'

/**
 * Night Exchange: a 1970s Indian telephone exchange. A dark panel, one yellow for the cord, amber and green lamps, and paper call slips.
 * The dark values are the panel. The light values are the paper: a slip sets color-scheme to light, and everything on it turns to ink.
 */
const YELLOW = '#ffc400'
const PANEL = '#12100d'
const INK = '#1b1712'
const PAPER = '#f1e6cf'
const AMBER = '#ff8a1f'
const family = 'Anek Latin Variable'
const fallbacks = '"Anek Devanagari Variable", system-ui, sans-serif'

export const boothTheme = defineTheme({
  name: 'booth',
  extends: neutralTheme,
  typography: {
    body: { family, fallbacks },
    heading: { family, fallbacks },
    code: { family: 'Courier Prime', fallbacks: '"Anek Devanagari Variable", "Courier New", monospace' },
    scale: { base: 16, ratio: 1.2 },
  },
  tokens: {
    '--color-accent': [YELLOW, YELLOW],
    '--color-on-accent': [INK, INK],
    '--color-text-accent': ['#7a5200', YELLOW],
    '--color-icon-accent': ['#7a5200', YELLOW],
    '--color-text-primary': [INK, '#f4ede0'],
    '--color-icon-primary': [INK, '#f4ede0'],
    // Darker inks on paper, bright lamps on the panel. Both pass 4.5:1 where they are used.
    '--color-success': ['#1c6239', '#5fd08a'],
    '--color-error': ['#a92b18', '#ff7a66'],
    '--color-warning': [AMBER, AMBER],
    // Matchbox red: the elephant. Never for words, where it is too dark on the panel.
    '--color-icon-red': ['#d6402b', '#d6402b'],
    '--color-background-body': [PAPER, PANEL],
    '--color-background-surface': [PAPER, PANEL],
    '--color-background-card': [PAPER, '#1d1914'],
    '--color-background-popover': [PAPER, '#251f18'],
    '--color-background-muted': ['#e0d2b4', '#292319'],
    '--color-text-secondary': ['#5f5545', '#a79c8a'],
    '--color-border': ['#c9b993', '#3b3428'],
    '--color-border-emphasized': ['#8f7f5d', '#6b5a35'],
    '--radius-element': '0.25rem',
    '--radius-container': '0.625rem',
    '--radius-chat': '0.625rem',
    '--text-display-1-size': 'clamp(2.9rem, 7.4vw, 6.75rem)',
    '--text-display-1-leading': '0.92',
    '--text-display-1-weight': '800',
    '--text-display-2-size': 'clamp(2.125rem, 4.6vw, 4rem)',
    '--text-display-2-leading': '1.02',
    '--text-display-2-weight': '700',
    '--text-display-3-size': 'clamp(1.5rem, 2.4vw, 2.125rem)',
    '--text-display-3-leading': '1.1',
    '--text-display-3-weight': '700',
  },
  components: {
    heading: {
      'type:display-1': { fontStretch: '112%', letterSpacing: '-0.035em' },
      'type:display-2': { fontStretch: '106%', letterSpacing: '-0.025em' },
      'type:display-3': { letterSpacing: '-0.015em' },
    },
    text: {
      'type:display-1': { fontStretch: '112%', letterSpacing: '-0.035em' },
      'type:display-2': { fontStretch: '106%', letterSpacing: '-0.025em' },
    },
    button: {
      base: { borderRadius: '0.25rem' },
      // For buttons that sit on the yellow sign.
      'variant:ink': { backgroundColor: INK, color: '#ffffff' },
    },
  },
})
