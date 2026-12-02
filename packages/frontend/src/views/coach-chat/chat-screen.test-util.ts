// For the Coach chat's tests (migration-plan.md, D6): the screen on the real store, and a stand-in
// for the server's Coach that answers at the request layer. No provider is ever called. A test file
// mocks lib/api-client.ts and hands its `apiClient` to `serveCoach`.
import { expect, vi } from 'vite-plus/test'
import CoachChat from '../CoachChat.solid.tsx'
import { CONSENT_VERSION } from '../../lib/coach.ts' // the consent a fixture grants is the current one, whatever its number
import { _resetAiConsent } from '../../lib/coach-consent.ts'
import { settleAwaited } from '../../lib/coach-awaited.ts'
import { setNav } from '../../lib/nav.ts'
import type { apiClient } from '../../lib/api-client.ts'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'
import { requiredTestValue } from '../../test-required.ts'
import { mountTopSheet, typeInto, unmountAll } from '../../components/sheets/top-sheet.test-util.ts'

export const toast = vi.fn()
export const nav = vi.fn()

/** A consenting profile that answered the intake. */
export const profile = (over: Partial<ProfileState> = {}): ProfileState => ({
  ...structuredClone(DEF),
  unit: 'kg',
  coach: {
    consent: { agreedAt: '2026-07-01T00:00:00Z', version: CONSENT_VERSION },
    profile: {
      goal: 'muscle',
      experience: 'new',
      daysPerWeek: 3,
      sessionMin: 60,
      preferredDays: [1, 3, 5],
      equipment: [],
    },
    log: [],
    snapshots: [],
    chat: [{ id: 'c1', role: 'user', kind: 'intake', at: 1 }],
    timings: [],
  },
  ...over,
})

export interface Status {
  job?: unknown
  pending?: unknown
  cap?: unknown
  last?: unknown
  lastError?: unknown
  maxMessageLen?: number
}
export const IDLE: Status = { job: null, pending: null, cap: null, last: null, maxMessageLen: 2200 }

/** What the server's Coach answers; a test changes it, or answers a path of its own with `on`. */
export interface CoachServer {
  status: Status
  /** Answers a POST (its body parsed) or a GET on that path instead. */
  on: Record<string, (body: unknown) => unknown>
  /** Every request, in order, with its parsed body. */
  calls: { path: string; method: string; body: unknown }[]
  count: (path: string) => number
}

/** The Coach's endpoints on `client`; a model on the server's own network, so nothing asks first. */
export function serveCoach(client: typeof apiClient): CoachServer {
  const server: CoachServer = {
    status: { ...IDLE },
    on: {},
    calls: [],
    count: (path) => server.calls.filter((c) => c.path === path).length,
  }
  vi.mocked(client).mockReset()
  vi.mocked(client).mockImplementation(async (path, opts) => {
    const body: unknown = typeof opts?.body === 'string' ? JSON.parse(opts.body) : undefined
    server.calls.push({ path, method: opts?.method ?? 'GET', body })
    const own = server.on[path]
    if (own) return await own(body)
    if (path === '/api/coach/status') return server.status
    if (path === '/api/coach/disclosure') return { provider: 'compatible', host: '192.168.1.20:11434', categories: [] }
    return {}
  })
  return server
}

/** What the client throws for a refusal: the server's words as the message, its body on `data`. */
export const refusal = (error: string, code: string, status = 409) =>
  Object.assign(new Error(error), { status, data: { error, code } })

/** A promise and what settles it, for an answer a test holds back. */
export function deferred<T = unknown>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

export let host: HTMLDivElement
let root: TestRoot | null = null
const sheets: TestRoot[] = []

type Setup = { S?: ProfileState; user?: { id: string } | null; config?: Record<string, unknown> }

/** The store, the toast and the navigation as the screen finds them. */
export function setUp({ S = profile(), user = { id: 'u1' }, config = { coach: { enabled: true } } }: Setup = {}) {
  localStorage.clear()
  _resetAiConsent()
  settleAwaited()
  toast.mockReset()
  nav.mockReset()
  setNav(nav)
  useStore.setState({
    S,
    user,
    config,
    ready: true,
    pushState: async () => {},
    refreshConfig: async () => useStore.getState().config,
  } as never)
  useUI.setState({ toast, sheets: [] } as never)
}

/** Lets every answered request land. */
export const settle = () =>
  interactAsync(async () => {
    for (let i = 0; i < 60; i++) await Promise.resolve()
  })

export async function mountChat() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root?.render(() => CoachChat()))
  await settle()
}

export function unmountChat() {
  unmountAll(sheets)
  interact(() => root?.unmount())
  root = null
  host?.remove()
}

export const topSheet = () => mountTopSheet(sheets)
export const chat = () => requiredTestValue(useStore.getState().S.coach?.chat)
export const replies = () => chat().filter((m) => m.role === 'coach')
export const byText = (re: RegExp, within: ParentNode = host) =>
  [...within.querySelectorAll<HTMLButtonElement>('button')].find((b) => re.test(b.textContent || ''))
export const textarea = () => requiredTestValue(host.querySelector<HTMLTextAreaElement>('.composer textarea'))

export async function click(el: Element | null | undefined) {
  expect(el).toBeTruthy()
  interact(() => requiredTestValue(el).dispatchEvent(new MouseEvent('click', { bubbles: true })))
  await settle()
}

export async function send(text: string) {
  interact(() => typeInto(textarea(), text))
  await click(host.querySelector('.composer .send'))
}
