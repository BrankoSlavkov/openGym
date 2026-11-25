import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { TestRouter } from '../router/testing.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const calls: { path: string; body: unknown }[] = []
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(async (path, init) => {
    calls.push({ path, body: init?.body ? JSON.parse(init.body) : null })
    if (path.startsWith('/api/oauth/request')) {
      if (path.includes('gone')) throw new Error('expired')
      return {
        id: 'r1',
        client: 'Claude',
        redirectHost: 'claude.ai',
        scopes: { workouts: 'view', plans: 'off', bodyweight: 'off', measurements: 'off', notes: 'off' },
      }
    }
    return { redirect: 'https://claude.ai/api/mcp/auth_callback?code=c&state=s' }
  }),
  appBase: () => '/',
  remoteAuth: () => null,
}))
const { default: Connect } = await import('./Connect.tsx')

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  calls.length = 0
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})
const mount = async (id: string) => {
  await interactAsync(async () => {
    root.render(
      <TestRouter initialEntries={['/connect/' + id]}>
        <Connect />
      </TestRouter>,
    )
  })
  await interactAsync(async () => {})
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
    expect(host.textContent).toContain('Claude wants to use your openGym')
    expect(host.textContent).toContain('claude.ai')
    await interactAsync(async () => {
      requiredTestValue(btn('Allow')).click()
    })
    const approve = calls.find((c) => c.path === '/api/oauth/approve')
    expect(requiredTestValue(approve).body).toEqual({
      id: 'r1',
      scopes: { workouts: 'view', plans: 'off', bodyweight: 'off', measurements: 'off', notes: 'off' },
      days: 90,
    })
    expect(assign).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?code=c&state=s')
  })
  it('an expired request says so and makes nothing', async () => {
    await mount('gone')
    expect(host.textContent).toContain('This sign-in has expired')
    expect(calls.some((c) => c.path === '/api/oauth/approve')).toBe(false)
  })
})
