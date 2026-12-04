/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Connections → API tokens (Solid): the list, making a token (shown once), revoking one
// and all, and the MCP address, against a mocked API.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { ConfirmOptions } from '../components/sheets/ConfirmSheet.solid.tsx'
import { requiredTestValue } from '../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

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

const { default: ApiTokensPage } = await import('./ApiTokens.solid.tsx')
const { useStore } = await import('../store/useStore.ts')
const { useUI } = await import('../store/useUI.ts')
const { mountTopSheet, unmountAll } = await import('../components/sheets/top-sheet.test-util.ts')

let host: HTMLDivElement, root: TestRoot
let toasts: string[] = []
const sheets: TestRoot[] = []
const settle = () => interactAsync(() => new Promise((r) => setTimeout(r, 0)))
const render = async () => {
  interact(() => root.render(() => <ApiTokensPage />))
  await settle()
  await settle()
}
const click = async (el: { click: () => void } | undefined) => {
  interact(() => requiredTestValue(el).click())
  await settle()
  await settle()
}
const byText = (h: HTMLDivElement, txt: string) =>
  [...h.querySelectorAll<HTMLElement>('button, .lrow')].find((b) => b.textContent.includes(txt))

const TOK = {
  id: 't_1',
  name: 'Claude',
  hint: 'abcdef',
  scopes: { workouts: 'view', plans: 'apply', bodyweight: 'off', measurements: 'off', notes: 'off' },
  created: Date.now() - 3600e3,
  exp: null,
  used: null,
}
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  toasts = []
  useUI.setState({ sheets: [], toast: (m: string) => void toasts.push(m) } as never)
  useStore.setState({ user: { id: 'u1' }, config: { api_tokens: true } } as never)
  mocks.calls = []
  mocks.confirm = null
  mocks.answers = {
    '/api/tokens': (b: unknown) =>
      b
        ? { token: 'ogt_' + 'x'.repeat(43), tokens: [TOK], id: 't_1' }
        : { tokens: [], days: [7, 30, 90, 365, 0], defaultDays: 90, mcp: true },
  }
})
afterEach(() => {
  unmountAll(sheets)
  interact(() => root.unmount())
  document.body.innerHTML = ''
})

describe('API tokens page', () => {
  it('shows the MCP address and an empty list, and makes a token that is shown once', async () => {
    await render()
    expect(host.textContent).toContain(location.origin + '/mcp')
    expect(host.textContent).toContain('No tokens yet')
    await click(byText(host, 'New token'))
    const sheet = mountTopSheet(sheets)
    await click(byText(sheet, 'Make token'))
    expect(mocks.calls.find(([p, body]) => p === '/api/tokens' && body)).toEqual([
      '/api/tokens',
      {
        name: 'API token',
        scopes: { workouts: 'view', plans: 'view', bodyweight: 'off', measurements: 'off', notes: 'off' },
        days: 90,
      },
    ])
    expect(requiredTestValue(sheet.querySelector('.intg-secret')).textContent).toBe('ogt_' + 'x'.repeat(43))
    expect(sheet.textContent).toContain('only time RepLedger shows it')
    expect(host.textContent).toContain('Claude')
  })

  it('will not make a token that sees nothing', async () => {
    await render()
    await click(byText(host, 'New token'))
    const sheet = mountTopSheet(sheets)
    for (const title of ['Workouts', 'Plans & routines']) {
      await click(byText(sheet, title))
      const pick = mountTopSheet(sheets)
      await click([...pick.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Off'))
    }
    await click(byText(sheet, 'Make token'))
    expect(requiredTestValue(sheet.querySelector('[role="alert"]')).textContent).toBe(
      'Pick at least one thing it may see.',
    )
    expect(mocks.calls.filter(([, body]) => body)).toEqual([])
  })

  it('lists a token with what it may do, and revokes it', async () => {
    mocks.answers['/api/tokens'] = { tokens: [TOK], mcp: false }
    mocks.answers['/api/tokens/revoke'] = { tokens: [], revoked: 1 }
    await render()
    expect(host.textContent).not.toContain('MCP address')
    expect(host.textContent).toContain('Sees: Workouts, Plans & routines. May change: Plans & routines')
    expect(host.textContent).toContain('Never used')
    await click(byText(host, 'Claude'))
    const sheet = mountTopSheet(sheets)
    expect(sheet.textContent).toContain('ogt_abcdef')
    await click(byText(sheet, 'Revoke'))
    expect(mocks.calls.find(([p]) => p === '/api/tokens/revoke')).toEqual(['/api/tokens/revoke', { id: 't_1' }])
    expect(toasts).toContain('Token revoked')
    expect(host.textContent).toContain('No tokens yet')
  })

  it('revokes every token after asking, once there is more than one', async () => {
    mocks.answers['/api/tokens'] = { tokens: [TOK, { ...TOK, id: 't_2', name: 'Cursor' }], mcp: false }
    mocks.answers['/api/tokens/revoke'] = { tokens: [], revoked: 2 }
    await render()
    await click(byText(host, 'Revoke all tokens'))
    expect(requiredTestValue(mocks.confirm).title).toBe('Revoke all tokens?')
    interact(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    await settle()
    await settle()
    expect(mocks.calls.find(([p]) => p === '/api/tokens/revoke')).toEqual(['/api/tokens/revoke', {}])
    expect(host.textContent).toContain('No tokens yet')
  })

  it('offers a retry when the server cannot be reached', async () => {
    mocks.answers['/api/tokens'] = () => {
      throw new Error('offline')
    }
    await render()
    expect(host.textContent).toContain('Could not reach your server')
    mocks.answers['/api/tokens'] = { tokens: [TOK] }
    await click(byText(host, 'Could not reach your server'))
    expect(host.textContent).not.toContain('Could not reach your server')
    expect(host.textContent).toContain('Claude')
  })
})
