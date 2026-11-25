import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → Connections → API tokens: the list, making a token (shown once), revoking, and the
// MCP address, against a mocked API.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => ({
  config: { api_tokens: true },
  closed: false,
  sheets: [] as import('../store/useUI.ts').SheetEntry['render'][],
  toasts: [] as string[],
  calls: [] as [string, unknown][],
  answers: {} as Record<string, unknown>,
  confirm: null as NonNullable<Parameters<typeof import('../sheets.tsx').confirmSheet>[0]> | null,
}))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({ S: {} as import('../lib/domain-types.ts').AppState, user: { id: 'u1' }, config: mocks.config })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: (m: string) => mocks.toasts.push(m),
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render']) => {
      mocks.sheets.push(render)
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(async (path, opts) => {
    const body = opts?.body ? JSON.parse(opts.body) : null
    mocks.calls.push([path, body])
    const a = mocks.answers[path]
    return typeof a === 'function' ? a(body) : (a ?? {})
  }),
  appBase: () => '/',
  remoteAuth: () => null,
}))
vi.mock('../lib/clipboard.ts', () => ({ copyText: vi.fn(async () => true) }))
vi.mock('../sheets.tsx', () => ({
  confirmSheet: (o: NonNullable<Parameters<typeof import('../sheets.tsx').confirmSheet>[0]>) => {
    mocks.confirm = o
  },
}))

const { default: ApiTokensPage } = await import('./ApiTokens.tsx')
const { tokenLine, mcpAddress } = await import('../lib/api-tokens.ts')

let host: HTMLElementTagNameMap['div'], root: TestRoot
const render = async (el: React.JSX.Element) => {
  await interactAsync(async () => {
    root.render(el)
  })
  await interactAsync(async () => {})
}
const openSheet = async () => {
  const el = requiredTestValue(mocks.sheets.at(-1))(() => {
    mocks.closed = true
  })
  const h = document.createElement('div')
  document.body.appendChild(h)
  const r = mountRoot(h)
  await interactAsync(async () => {
    r.render(el)
  })
  return h
}
const click = async (el: { click: () => void } | undefined) => {
  await interactAsync(async () => {
    requiredTestValue(el).click()
  })
  await interactAsync(async () => {})
}
const byText = (h: HTMLDivElement, txt: string) =>
  [...h.querySelectorAll<HTMLElement>('button, .lrow, [role=button]')].find((b) => b.textContent.includes(txt))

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
  mocks.sheets = []
  mocks.calls = []
  mocks.toasts = []
  mocks.confirm = null
  mocks.answers = {
    '/api/tokens': (b: unknown) =>
      b
        ? { token: 'ogt_' + 'x'.repeat(43), tokens: [TOK], id: 't_1' }
        : { tokens: [], days: [7, 30, 90, 365, 0], defaultDays: 90, mcp: true },
  }
})
afterEach(() => {
  void interact(() => root.unmount())
  document.body.innerHTML = ''
})

describe('API tokens page', () => {
  it('shows the MCP address and an empty list, and makes a token that is shown once', async () => {
    await render(<ApiTokensPage />)
    expect(host.textContent).toContain('http://localhost:3000/mcp'.replace('http://localhost:3000', location.origin))
    expect(host.textContent).toContain('No tokens yet')
    await click(byText(host, 'New token'))
    const sheet = await openSheet()
    await click(byText(sheet, 'Make token'))
    expect(mocks.calls.at(-1)).toEqual([
      '/api/tokens',
      {
        name: 'API token',
        scopes: { workouts: 'view', plans: 'view', bodyweight: 'off', measurements: 'off', notes: 'off' },
        days: 90,
      },
    ])
    expect(requiredTestValue(sheet.querySelector('.intg-secret')).textContent).toBe('ogt_' + 'x'.repeat(43))
    expect(sheet.textContent).toContain('only time openGym shows it')
    expect(host.textContent).toContain('Claude')
  })

  it('lists a token with what it may do, and revokes it', async () => {
    mocks.answers['/api/tokens'] = { tokens: [TOK], mcp: false }
    mocks.answers['/api/tokens/revoke'] = { tokens: [], revoked: 1 }
    await render(<ApiTokensPage />)
    expect(host.textContent).not.toContain('MCP address')
    expect(host.textContent).toContain('Sees: Workouts, Plans & routines. May change: Plans & routines')
    expect(host.textContent).toContain('Never used')
    await click(byText(host, 'Claude'))
    const sheet = await openSheet()
    expect(sheet.textContent).toContain('ogt_abcdef')
    await click(byText(sheet, 'Revoke'))
    expect(mocks.calls.at(-1)).toEqual(['/api/tokens/revoke', { id: 't_1' }])
    expect(mocks.toasts).toContain('Token revoked')
    expect(host.textContent).toContain('No tokens yet')
  })
})

describe('helpers', () => {
  it('tokenLine and mcpAddress', () => {
    expect(tokenLine({ workouts: 'off' })).toBe('Sees nothing right now')
    expect(mcpAddress({ origin: 'https://g.example', pathname: '/' })).toBe('https://g.example/mcp')
  })
})
