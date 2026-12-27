import type { AddressInfo } from 'node:net'
import { afterAll, expect, it, vi } from 'vitest'

vi.mock('../server/store.ts', async (real) => ({ ...(await real<object>()), get: async () => undefined, addWithin: async () => true }))
for (const k of ['SARVAM_AGENT_KEY', 'SARVAM_ORG_ID', 'SARVAM_WORKSPACE_ID', 'SARVAM_APP_ID', 'SARVAM_APP_VERSION', 'SARVAM_CONNECTION_ID', 'SARVAM_AGENT_PHONE']) vi.stubEnv(k, '1')
vi.stubEnv('CALL_CODE', 'secret')
vi.stubEnv('VERCEL', '1')
const { default: app } = await import('../server/index.ts')
const server = app.listen(0)
const url = `http://localhost:${(server.address() as AddressInfo).port}/api`
afterAll(() => (server.close(), vi.unstubAllEnvs()))
const PRIVATE = ['spentToday', 'cap', 'callsMissing', 'callsToday', 'callCap', 'places']

it('tells visitors nothing about usage, and the site admin everything', async () => {
  const health = await (await fetch(`${url}/health`)).json()
  expect(health.calls).toBe(true)
  for (const k of PRIVATE) expect(health).not.toHaveProperty(k)
  const ask = (code: string) => fetch(`${url}/usage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) })
  expect((await ask('wrong')).status).toBe(403)
  expect(Object.keys(await (await ask('secret')).json()).sort()).toEqual([...PRIVATE].sort())
})
