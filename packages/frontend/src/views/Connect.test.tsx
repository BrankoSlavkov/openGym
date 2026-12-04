/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The MCP connector's consent screen (Solid): who asks, what it may see, and the answer.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const calls: { path: string; body: unknown }[] = []
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(async (path: string, init?: { body?: string }) => {
    calls.push({ path, body: init?.body ? JSON.parse(init.body) : null })
    if (path.startsWith('/api/oauth/request')) {
      if (path.includes('gone')) throw new Error('expired')
      return {
        id: 'r1',
        client: 'Claude',
        redirectHost: 'claude.ai',
        loopback: path.includes('local'),
        scopes: { workouts: 'view', plans: 'off', bodyweight: 'off', measurements: 'off', notes: 'off' },
      }
    }
    return { redirect: 'https://claude.ai/api/mcp/auth_callback?code=c&state=s' }
  }),
  appBase: () => '/',
  remoteAuth: () => null,
}))
const { default: Connect } = await import('./Connect.solid.tsx')
const { setNav } = await import('../lib/nav.ts')

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  calls.length = 0
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})
const settle = () => interactAsync(() => new Promise((r) => setTimeout(r, 0)))
const mount = async (id: string) => {
  interact(() => root.render(() => <Connect pathname={'/connect/' + id} params={{ id }} />))
  await settle()
  await settle()
}
const btn = (text: string) => [...host.querySelectorAll<HTMLElement>('.btn')].find((b) => b.textContent.trim() === text)

describe('the connector consent screen', () => {
  it('names the assistant and where it goes back, and approves with the scopes it shows', async () => {
    const assign = vi.fn()
    Object.defineProperty(window, 'location', {
      // oxlint-disable-next-line typescript/no-misused-spread -- The fixture copies enumerable overrides, not browser prototypes.
      value: { ...Object.assign({}, window.location), assign },
      writable: true,
    })
    await mount('r1')
    expect(calls[0].path).toBe('/api/oauth/request?id=r1')
    expect(host.textContent).toContain('Claude wants to use your RepLedger')
    expect(host.textContent).toContain('claude.ai')
    expect(host.querySelector('[role="note"]')).toBeNull()
    interact(() => requiredTestValue(btn('Allow')).click())
    await settle()
    const approve = calls.find((c) => c.path === '/api/oauth/approve')
    expect(requiredTestValue(approve).body).toEqual({
      id: 'r1',
      scopes: { workouts: 'view', plans: 'off', bodyweight: 'off', measurements: 'off', notes: 'off' },
      days: 90,
    })
    expect(assign).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?code=c&state=s')
  })

  it('warns when the answer goes back to a program on this computer', async () => {
    await mount('local')
    expect(requiredTestValue(host.querySelector('[role="note"]')).textContent).toContain('program on this computer')
  })

  it('an expired request says so, makes nothing, and leads home', async () => {
    const go = vi.fn()
    setNav(go)
    await mount('gone')
    expect(host.textContent).toContain('This sign-in has expired')
    expect(calls.some((c) => c.path === '/api/oauth/approve')).toBe(false)
    interact(() => requiredTestValue(btn('Back to RepLedger')).click())
    expect(go).toHaveBeenCalledWith('/home')
  })
})
