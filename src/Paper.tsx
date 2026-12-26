import { VStack } from '@astryxdesign/core/Stack'
import { Theme } from '@astryxdesign/core/theme'
import type { ComponentProps } from 'react'
import { defaultThemeSlug, themes } from './astryx-themes'

/** A torn paper slip. The theme's light side is ink on paper, so everything on it, buttons included, follows. */
export const Paper = ({ best, className = '', ...rest }: ComponentProps<typeof VStack> & { best?: boolean }) => (
  <Theme theme={themes[defaultThemeSlug]} mode="light"><VStack gap={3} {...rest} className={`tc-slip ${best ? 'is-best' : ''} ${className}`} /></Theme>
)
