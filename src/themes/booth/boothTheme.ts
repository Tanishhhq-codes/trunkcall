import { defineTheme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral'

/** The neutral theme, dressed as a 1970s telephone exchange at night: a near-black panel, warm paper-white lettering, one yellow for the cord and amber lamps. */
const YELLOW = '#ffcb05'
const INK = '#0f0e0b'
const PAPER = '#f1e8d4'
const AMBER = '#ff9a1f'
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
    '--color-text-accent': ['#8a5d00', YELLOW],
    '--color-icon-accent': ['#8a5d00', YELLOW],
    '--color-text-primary': ['#1d1b16', PAPER],
    '--color-icon-primary': ['#1d1b16', PAPER],
    '--color-warning': [AMBER, AMBER],
    '--color-background-body': ['#f2f2ef', INK],
    '--color-background-surface': ['#f2f2ef', INK],
    '--color-background-card': ['#ffffff', '#1a1813'],
    '--color-background-popover': ['#ffffff', '#221f19'],
    '--color-background-muted': ['#e6e6e1', '#232019'],
    '--color-text-secondary': ['#5a5a53', '#b0a691'],
    '--color-border': ['#d8d8d1', '#38332a'],
    '--radius-element': '0.375rem',
    '--radius-container': '0.625rem',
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
      base: { borderRadius: '0.375rem' },
      // For buttons that sit on the yellow sign.
      'variant:ink': { backgroundColor: INK, color: '#ffffff' },
    },
  },
})
