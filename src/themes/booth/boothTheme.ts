import { defineTheme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral'

/** The neutral theme, dressed as an Indian STD/PCO phone booth: signboard yellow on near-black. */
const YELLOW = '#ffcb05'
const INK = '#0c0c0b'
const family = 'Anek Latin Variable'
const fallbacks = '"Anek Devanagari Variable", system-ui, sans-serif'

export const boothTheme = defineTheme({
  name: 'booth',
  extends: neutralTheme,
  typography: {
    body: { family, fallbacks },
    heading: { family, fallbacks },
    scale: { base: 16, ratio: 1.2 },
  },
  tokens: {
    '--color-accent': [YELLOW, YELLOW],
    '--color-on-accent': [INK, INK],
    '--color-text-accent': ['#8a5d00', YELLOW],
    '--color-icon-accent': ['#8a5d00', YELLOW],
    '--color-background-body': ['#f2f2ef', INK],
    '--color-background-surface': ['#f2f2ef', INK],
    '--color-background-card': ['#ffffff', '#181816'],
    '--color-background-popover': ['#ffffff', '#1f1f1c'],
    '--color-background-muted': ['#e6e6e1', '#20201d'],
    '--color-text-secondary': ['#5a5a53', '#a3a39a'],
    '--color-border': ['#d8d8d1', '#2c2c28'],
    '--radius-element': '0.875rem',
    '--radius-container': '1.75rem',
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
      base: { borderRadius: '9999px' },
      // For buttons that sit on the yellow sign.
      'variant:ink': { backgroundColor: INK, color: '#ffffff' },
    },
  },
})
