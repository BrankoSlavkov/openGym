/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Connections (Solid): the calendar feed row with its state, the API tokens row, and the
// MCP row, which opens the docs where the server hands out no tokens.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => ({
  calendar: { on: true } as Record<string, unknown>,
  feedSheet: null as null | ((feed: { on: boolean }) => void),
}))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(async (path: string) => (path === '/api/calendar' ? mocks.calendar : {})),
  appBase: () => '/',
  remoteAuth: () => null,
}))
vi.mock('../components/CalendarFeedSheet.solid.tsx', () => ({
  calendarFeedSheet: (onChange: (feed: { on: boolean }) => void) => {
    mocks.feedSheet = onChange
  },
}))

const { default: ConnectionsPage } = await import('./Connections.solid.tsx')
const { useStore } = await import('../store/useStore.ts')
const { setNav } = await import('../lib/nav.ts')

let host: HTMLDivElement, root: TestRoot
const go = vi.fn()
const settle = () => interactAsync(() => new Promise((r) => setTimeout(r, 0)))
const row = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title)
const render = async () => {
  interact(() => root.render(() => <ConnectionsPage />))
  await settle()
  await settle()
}
beforeEach(() => {
  go.mockClear()
  setNav(go)
  mocks.calendar = { on: true }
  mocks.feedSheet = null
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  useStore.setState({ user: null, config: null } as never)
})

describe('the Connections page', () => {
  it('shows the calendar feed state and follows its sheet, and opens API tokens', async () => {
    useStore.setState({ user: { id: 'u1' }, config: { api_tokens: true } } as never)
    await render()
    expect(requiredTestValue(requiredTestValue(row('Calendar feed')).querySelector('.lrow-v')).textContent).toBe('On')
    interact(() => requiredTestValue(row('Calendar feed')).click())
    interact(() => requiredTestValue(mocks.feedSheet)({ on: false }))
    expect(requiredTestValue(requiredTestValue(row('Calendar feed')).querySelector('.lrow-v')).textContent).toBe('Off')
    interact(() => requiredTestValue(row('API tokens')).click())
    expect(go).toHaveBeenCalledWith('/settings/api-tokens')
    interact(() => requiredTestValue(row('MCP server')).click())
    expect(go).toHaveBeenCalledTimes(2)
  })

  it('without tokens on the server only the MCP row is left, and it opens the docs', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    useStore.setState({ user: { id: 'u1' }, config: {} } as never)
    await render()
    expect(row('Calendar feed')).toBeUndefined()
    expect(row('API tokens')).toBeUndefined()
    interact(() => requiredTestValue(row('MCP server')).click())
    expect(open).toHaveBeenCalledWith(
      'https://github.com/DuarteSantos8/openGym/blob/main/mcp/README.md',
      '_blank',
      'noopener',
    )
    expect(go).not.toHaveBeenCalled()
    open.mockRestore()
  })
})
