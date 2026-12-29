import type { ClientModule } from 'claude-code'
import { draw, FRAMES } from './art'

const Elephant: ClientModule<{ isCalling: boolean }, number> = ({ isCalling }, surface) => {
  if (surface.state === undefined) {
    let n = 0
    surface.setState(0)
    surface.every(isCalling ? 300 : 1200, () => {
      if (surface.isWindowFocused && !surface.isMotionReduced) surface.setState(++n % FRAMES)
    })
  }
  return draw(surface.elements.Box, surface.elements.Text, isCalling, surface.state ?? 0)
}
export default Elephant
