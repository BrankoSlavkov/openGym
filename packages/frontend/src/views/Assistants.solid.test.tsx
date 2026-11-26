/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Use your subscription (sub-connect-146), in Solid: the address to paste, the three assistants, the
// live "Connected via Claude" once the connector has used its token, disconnecting, and the honest
// screen where no assistant could reach this openGym.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import type { ConfirmOptions } from '../components/sheets/ConfirmSheet.solid.tsx'

const mocks = vi.hoisted(() => ({
  calls: [] as [string, unknown][],
  answers: {} as Record<string, unknown>,
  confirm: null as ConfirmOptions | null,
}))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(async (path: string, opts?: { body?: string }) => {
    const body = opts?.body ? JSON.parse(opts.body) : null
    mocks.calls.push([path, body])
    const a = mocks.answers[path]
    return typeof a === 'function' ? a(body) : (a ?? {})
  }),
  appBase: () => '/',
  remoteAuth: () => null,
}))
vi.mock('../lib/clipboard.ts', () => ({ copyText: vi.fn(async () => true) }))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', () => ({
  confirmSheet: (o: ConfirmOptions) => {
    mocks.confirm = o
  },
}))

const { default: Assistants } = await import('./Assistants.solid.tsx')
const { reachability, connectionOf, connectorsOf } = await import('../lib/assistants.ts')
const { useStore } = await import('../store/useStore.ts')
const { useUI } = await import('../store/useUI.ts')
const { setNav } = await import('../lib/nav.ts')

let host: HTMLDivElement, root: TestRoot
let toasts: string[] = []
const settle = () => interactAsync(() => new Promise((r) => setTimeout(r, 0)))
const render = async () => {
  interact(() => root.render(() => <Assistants />))
  await settle()
  await settle()
}
const click = async (el: { click: () => void }) => {
  interact(() => el.click())
  await settle()
}
const byText = (h: HTMLDivElement, txt: string) =>
  [...h.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes(txt))
const CONN = (assistant: string, used: number | null) => ({
  id: 't_' + assistant,
  name: 'x (connector)',
  hint: 'abc',
  scopes: { workouts: 'view', plans: 'apply', bodyweight: 'off', measurements: 'off', notes: 'off' },
  created: 1,
  exp: null,
  used,
  connector: { assistant, client: assistant },
})
const signIn = (user: { id: string } | null, config: Record<string, unknown>) =>
  useStore.setState({ user, config, refreshConfig: async () => config } as never)

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  toasts = []
  useUI.setState({ toast: (m: string) => void toasts.push(m) } as never)
  setNav(vi.fn())
  signIn({ id: 'u1' }, { api_tokens: true, mcp: true })
  mocks.calls = []
  mocks.confirm = null
  mocks.answers = { '/api/tokens': { tokens: [] } }
})
afterEach(() => {
  interact(() => root.unmount())
  document.body.innerHTML = ''
})

describe('lib/assistants', () => {
  it('knows which addresses the internet can reach', () => {
    expect(reachability('https://gym.example.com/mcp')).toBe('public')
    expect(reachability('http://gym.example.com/mcp')).toBe('http')
    expect(reachability('http://192.168.1.20:8080/mcp')).toBe('local')
    expect(reachability('https://opengym.local/mcp')).toBe('local')
    expect(reachability('http://localhost:5173/mcp')).toBe('local')
    expect(reachability('https://100.101.1.2/mcp')).toBe('local')
  })
  it('picks the used connection of an assistant, and only connector tokens', () => {
    const plain = { id: 'p', scopes: {}, created: 5 }
    const list = [plain, CONN('claude', null), { ...CONN('claude', 9), id: 't_c2' }, CONN('chatgpt', null)]
    expect(connectorsOf(list).map((t) => t.id)).toEqual(['t_c2', 't_claude', 't_chatgpt'])
    expect(requiredTestValue(connectionOf(list, 'claude')).id).toBe('t_c2')
    expect(connectionOf(list, 'gemini')).toBe(null)
  })
})

describe('Use your subscription (Solid)', () => {
  it('shows the address, three assistants and the steps of the one picked', async () => {
    await render()
    expect(requiredTestValue(host.querySelector<HTMLElement>('.as-addr code')).textContent).toBe(
      location.origin + '/mcp',
    )
    expect([...host.querySelectorAll<HTMLElement>('.as-card-t')].map((e) => e.textContent)).toEqual([
      'Claude',
      'ChatGPT',
      'Gemini',
    ])
    expect(host.textContent).toContain('Where available')
    await click(requiredTestValue(byText(host, 'Claude')))
    expect(requiredTestValue(byText(host, 'Claude')).getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelectorAll<HTMLElement>('.as-steps li')).toHaveLength(3)
    expect(host.textContent).toContain('Not connected yet')
    await click(requiredTestValue(byText(host, 'Copy server address')))
    expect(toasts).toContain('Copied')
  })

  it('says "Connected via Claude" once Claude has used its token, and disconnects it', async () => {
    mocks.answers['/api/tokens'] = { tokens: [CONN('claude', Date.now() - 60000)] }
    mocks.answers['/api/tokens/revoke'] = { tokens: [] }
    await render()
    expect(host.querySelector<HTMLElement>('.as-card .as-ok')).toBeTruthy()
    await click(requiredTestValue(byText(host, 'Claude')))
    expect(requiredTestValue(host.querySelector<HTMLElement>('.as-status.ok')).textContent).toContain(
      'Connected via Claude',
    )
    await click(
      requiredTestValue(
        [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Disconnect')),
      ),
    )
    expect(requiredTestValue(mocks.confirm).title).toContain('Claude')
    interact(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    await settle()
    await settle()
    expect(mocks.calls.find(([p]) => p === '/api/tokens/revoke')).toEqual(['/api/tokens/revoke', { id: 't_claude' }])
    expect(toasts).toContain('Disconnected')
    expect(host.querySelector<HTMLElement>('.as-card .as-ok')).toBe(null)
  })

  it('"Test the connection" looks again and says what it found', async () => {
    await render()
    await click(requiredTestValue(byText(host, 'ChatGPT')))
    mocks.answers['/api/tokens'] = { tokens: [CONN('chatgpt', null)] }
    await click(requiredTestValue(byText(host, 'Test the connection')))
    await settle()
    expect(toasts.at(-1)).toContain('Signed in, but ChatGPT hasn’t called yet')
    expect(host.textContent).toContain('Waiting for ChatGPT to call')
  })

  it('is honest when there is no server: in-app options instead, nothing to copy', async () => {
    signIn(null, { api_tokens: true, mcp: true })
    await render()
    expect(host.querySelector<HTMLElement>('.as-addr')).toBe(null)
    expect(host.textContent).toContain('What works right now')
    expect(host.textContent).toContain('Got Claude Max?')
    expect(mocks.calls).toEqual([])
  })

  it('names the switch when the server has connectors off', async () => {
    signIn({ id: 'u1' }, { api_tokens: true })
    await render()
    expect(host.textContent).toContain('MCP=on')
  })
})
