/** Who is being called, or null when nobody is. */
export type Call = { who: string } | null

declare module 'claude-code' {
  interface PluginState {
    'trunkcall-elephant': { call: Call }
  }
}
