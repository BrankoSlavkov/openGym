/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import type { Element as SolidElement } from 'solid-js'
import { typeInto } from '../../components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from '../../test-required.ts'
//
// The operator's side of the Coach. This screen is the only place the feature can be switched
// off for everyone, the only place a stored provider credential can be destroyed, and the only
// place the daily spend caps on somebody's API key are set — so the tests here are about what
// it WRITES, not what it draws.
//
// Every test drives the real component against a fake /api/admin/coach* and asserts the request
// that left (path, method, body) and what the screen does with the answer. The three paths that
// cannot be undone come first: the master switch, "Remove" (disconnect) and the caps.
//
import { afterEach, beforeEach, expect, vi } from 'vite-plus/test'
import AdminCoach from '../AdminCoach.solid.tsx'
vi.mock('../../store/useStore.ts', () => ({
  useStore: {
    getState: () => ({ refreshConfig: () => Promise.resolve() }),
    subscribe: () => () => {},
  },
}))
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'

type JsonRequestOptions = Omit<import('../../lib/api.ts').ApiOptions, 'body'> & { body?: string }
interface ApiCall {
  path: string
  method: string
  body: Record<string, unknown> | undefined
}
type CoachStatus = import('../../generated/models/index.ts').AdminCoach
const fixture = vi.hoisted(() => ({
  calls: [] as ApiCall[],
  routes: {} as Record<string, unknown>,
  sheets: [] as ((close: () => void) => SolidElement)[],
  toast: vi.fn<(...args: unknown[]) => void>(),
}))

// One fake API. `routes` maps a path to a value, a function of the parsed body, or an Error to
// reject with — so a test can say "the server refuses this" without touching the component.
vi.mock('../../lib/api.ts', () => ({
  api: (path: string, opts: JsonRequestOptions = {}) => {
    const body = opts.body ? (JSON.parse(opts.body) as Record<string, unknown>) : undefined
    fixture.calls.push({ path, method: opts.method || 'GET', body })
    const route = fixture.routes[path]
    if (route === undefined) return Promise.reject(new Error('no route for ' + path))
    const answer: unknown = typeof route === 'function' ? route(body) : route
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)
  },
}))

vi.mock('../../store/useUI.ts', () => {
  const snap = () => ({
    toast: (...a: unknown[]) => fixture.toast(...a),
    openSheet: (
      _render: import('../../store/useUI.ts').SheetEntry['render'],
      opts: import('../../store/useUI.ts').SheetOptions,
    ) => {
      fixture.sheets.push(requiredTestValue(opts.view))
      return { id: 's', close: () => {}, lock: () => {} }
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})

/* ------------------------------ fixtures ------------------------------ */

// Shaped exactly like GET /api/admin/coach in api/coach/routes.js.
const PROVIDERS = [
  {
    id: 'anthropic',
    label: 'Claude',
    runtime: 'HTTPS',
    setupToken: true,
    deviceLogin: false,
    apiKey: true,
    http: true,
    baseUrl: false,
    keyOptional: false,
    keyPlaceholder: 'sk-ant-…',
    defaultModel: 'claude-sonnet-4',
    connected: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    runtime: 'HTTPS',
    setupToken: false,
    deviceLogin: false,
    apiKey: true,
    http: true,
    baseUrl: false,
    keyOptional: false,
    keyPlaceholder: 'sk-…',
    defaultModel: 'gpt-4o',
    connected: false,
  },
  {
    id: 'compatible',
    label: 'OpenAI-compatible',
    runtime: 'HTTPS',
    setupToken: false,
    deviceLogin: false,
    apiKey: true,
    http: true,
    baseUrl: true,
    keyOptional: true,
    keyPlaceholder: null,
    defaultModel: null,
    connected: false,
  },
  {
    id: 'claude',
    label: 'Claude Code',
    runtime: 'Fixture',
    setupToken: true,
    deviceLogin: false,
    apiKey: false,
    http: false,
    baseUrl: false,
    keyOptional: false,
    keyPlaceholder: null,
    defaultModel: null,
    connected: false,
  },
  {
    id: 'fixture',
    label: 'Built-in fixture',
    runtime: 'HTTPS',
    setupToken: false,
    deviceLogin: false,
    apiKey: false,
    http: false,
    baseUrl: false,
    keyOptional: false,
    keyPlaceholder: null,
    defaultModel: null,
    connected: false,
  },
]

export const status = (over: Partial<CoachStatus> = {}): CoachStatus => ({
  disabledByEnv: false,
  enabled: true,
  provider: 'anthropic',
  providers: PROVIDERS,
  model: 'claude-sonnet-4',
  models: {},
  baseUrl: null,
  knownModels: null,
  caps: { perProfileDaily: 5, instanceDaily: 50 },
  community: false,
  runtime: { ok: true, version: 'HTTPS · api.anthropic.com · 8 models', error: null, needsKey: false },
  authMode: 'instance',
  boundUid: null,
  auth: { state: 'connected', type: 'apikey', account: 'ops@example.com', connectedAt: '2026-09-21T10:00:00Z' },
  unprivileged: { ok: true, dropped: false, why: 'this provider runs no child process' },
  jobsToday: 3,
  lastSuccess: { at: '2026-09-21T10:00:00Z' },
  lastError: null,
  recent: [],
  ...over,
})

/* ------------------------------- harness ------------------------------- */

export let host: HTMLElementTagNameMap['div'],
  root: TestRoot,
  sheetHost: HTMLElementTagNameMap['div'],
  sheetRoot: TestRoot

beforeEach(() => {
  fixture.calls.length = 0
  fixture.sheets.length = 0
  fixture.toast.mockClear()
  fixture.routes = {
    '/api/admin/coach': status(),
    '/api/admin/coach/config': { ok: true },
    '/api/admin/coach/disconnect': { ok: true },
    '/api/admin/coach/connect': { ok: true },
    '/api/admin/coach/models': { ok: true, models: ['a', 'b'] },
    '/api/admin/coach/test': { ok: true },
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  sheetHost = document.createElement('div')
  document.body.appendChild(sheetHost)
  sheetRoot = mountRoot(sheetHost)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  interact(() => sheetRoot.unmount())
  sheetHost.remove()
})

export const settle = () =>
  interactAsync(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
export const mount = async () => {
  interact(() => {
    root.render(() => <AdminCoach />)
  })
  await settle()
}
export const tap = async (el: HTMLElement | null | undefined) => {
  await interactAsync(async () => {
    requiredTestValue(el).click()
    await new Promise((r) => setTimeout(r, 0))
  })
}

export const btn = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === label)
// Remove asks first (2026-09-22). Tap it, then press the dialog's own confirm.
export const removeConfirmed = async () => {
  await tap(btn('Remove'))
  await openLastSheet()
  await tap(sheetBtn('Remove'))
}
export const chip = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button.chip')].find((b) => b.textContent.startsWith(label))
export const master = () => host.querySelector<HTMLElement>('[role="switch"]')
export const sent = (path: string) => fixture.calls.filter((c) => c.path === path)

export const blurWith = async (el: HTMLInputElement, value: string) => {
  await interactAsync(async () => {
    typeInto(el, value)
    el.dispatchEvent(new Event('blur', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 0))
  })
}
export const pick = async (el: HTMLSelectElement | null, value: string) => {
  await interactAsync(async () => {
    const select = requiredTestValue(el)
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 0))
  })
}

// Opens the last sheet the screen asked for into its own root and returns it.
export const openLastSheet = async () => {
  expect(fixture.sheets.length).toBeGreaterThan(0)
  const close = vi.fn()
  interact(() => {
    sheetRoot.render(() => requiredTestValue(fixture.sheets.at(-1))(close))
  })
  await settle()
  return { close }
}
export const sheetBtn = (label: string) =>
  [...sheetHost.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === label)
export const sheetFields = () => [...sheetHost.querySelectorAll<HTMLInputElement>('input')]

export const mocks = fixture
