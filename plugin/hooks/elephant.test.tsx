import { expect, mock, test } from 'claude-code/testing'

const BAND = { plugin: 'trunkcall-elephant', component: 'AbovePrompt' as const, props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 80, scroll: { offset: 0, bodyRows: 20 }, view: {} } as any }
const RINGING = 'Calling Sharma Store now. This is a real phone call. call_id: a1'

for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
  test(`sleeps, calls and sleeps again on ${surface}`, async ($, on) => {
    const clock = mock.clock(on)
    let answer = RINGING, isError = false
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('tool.call', () => ({ result: [{ type: 'text', text: answer }], ...(isError && { isError }) }) as any)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface })
    const sees = async (text: RegExp) => expect(!!(await ui.find({ type: 'Text', text }))).toBe(true)
    const use = async (tool: string, says: string, failed = false) => { answer = says; isError = failed; await $.tool.call({ tool: `mcp__claude_ai_trunkcall__${tool}` } as any); await clock.settle() }

    await sees(/asleep/)
    await use('call_business', 'Nothing has been dialled. The call to Sharma Store is ready')
    await sees(/asleep/)
    await use('call_business', RINGING)
    await sees(/On the phone with Sharma Store/)
    await use('find_businesses', '[]')
    await use('get_call', 'Something went wrong.', true)
    await use('get_call', 'The call to Sharma Store is not finished, or its result is not ready.')
    await sees(/On the phone/)
    await use('get_call', 'Sharma Store did not pick up.')
    await sees(/asleep/)

    // Approved on the web page, so the first news of it comes from get_call; then nobody asks again.
    await use('get_call', 'The call to Mom is not finished, or its result is not ready.')
    await sees(/On the phone with Mom/)
    await clock.advance(5 * 60_000)
    await sees(/asleep/)
    await ui.unmount()
  })
}

test('the drawing moves', async ($, on) => {
  mock.clock(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' as const })
  const snores = async () => !!(await ui.find({ type: 'Text', in: 'asleep', text: /z/ }))
  expect(await snores()).toBe(false)
  await ui.advance(1200)
  expect(await snores()).toBe(true)
  await ui.unmount()
})
