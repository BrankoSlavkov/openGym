import { requiredTestValue } from '../test-required.ts'
// Compare with others: the cohort share switch is the server's (POST /api/coach/cohort/share).
// It used to write its boolean into S.coach.share too, the map of what the Coach may read
// (CoachSees.tsx), so a tap reset those choices.
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { parseHTML } from 'linkedom'
import { afterEach, describe, expect, it, vi, type Mock } from 'vite-plus/test';
import CoachChat from './CoachChat.tsx'
import { setCohortShare } from '../lib/coach-api.ts'
import { CONSENT_VERSION } from '../lib/coach.ts'
import type { AppState } from '../lib/domain-types.ts'
import { interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

type SheetRender = (close: () => void) => ReactNode

const mocks: { S: AppState | null; openSheet: Mock<(render: SheetRender) => void> } = vi.hoisted(() => ({
  S: null as import('../lib/domain-types.ts').AppState | null,
  openSheet: vi.fn<(render: SheetRender) => void>(),
}))

vi.mock('../store/useStore.ts', () => {
  const snapshot = () => ({
    S: mocks.S,
    user: { id: 'u1' },
    ready: true,
    config: { coach: { enabled: true, community: true } },
    update: (mut: (s: AppState | null) => void) => mut(mocks.S),
  })
  const useStore = Object.assign((selector: (s: ReturnType<typeof snapshot>) => unknown) => selector(snapshot()), {
    getState: snapshot,
  })
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snapshot = () => ({ toast: vi.fn(), openSheet: mocks.openSheet })
  const useUI = Object.assign(
    (selector?: (s: ReturnType<typeof snapshot>) => unknown) => (selector ? selector(snapshot()) : snapshot()),
    { getState: snapshot },
  )
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../lib/coach-api.ts', () => ({
  useCoachStatus: () => ({
    pending: null,
    job: null,
    cap: null,
    loading: false,
    lastError: null,
    last: null,
    refresh: vi.fn(),
    maxMessageLen: 2000,
  }),
  resolvePending: vi.fn(() => Promise.resolve({})),
  cohortStats: vi.fn(() => Promise.resolve({ ok: false, enabled: true, sharing: false })),
  setCohortShare: vi.fn(() => Promise.resolve({ ok: true, sharing: true })),
  JOB_ERRORS: { internal: 'x' },
  ensureAiConsent: vi.fn(() => Promise.resolve(true)),
  isDeclined: () => false,
  awaitedJob: () => null,
  settleAwaited: vi.fn(),
}))
vi.mock('../sheets.tsx', () => ({ confirmSheet: vi.fn() }))

const roots: TestRoot[] = []
afterEach(async () => {
  await interactAsync(async () => {
    for (const r of roots.splice(0)) r.unmount()
  })
})

function installDom() {
  const { window } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    Node: window.Node,
    Element: window.Element,
    Event: window.Event,
    IS_REACT_ACT_ENVIRONMENT: true,
  })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: window.navigator })
  return window
}

async function render(node: ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  roots.push(root)
  await interactAsync(async () => {
    root.render(node)
  })
  return host
}

async function click(el: Element | null | undefined) {
  if (!el) throw new Error('nothing to click')
  await interactAsync(async () => {
    el.dispatchEvent(new Event('click', { bubbles: true }))
  })
}

describe('the cohort comparison', () => {
  it('saves the share on the server and leaves what the Coach may read alone', async () => {
    installDom()
    const S: AppState = {
      unit: 'kg',
      workouts: [],
      routines: [],
      coach: {
        consent: { agreedAt: '2026-07-01T00:00:00Z', version: CONSENT_VERSION },
        profile: { goal: 'muscle', experience: 'new', daysPerWeek: 3 },
        chat: [],
        share: { history: false, notes: true },
      },
    }
    mocks.S = S
    const page = await render(createElement(CoachChat))
    await click([...page.querySelectorAll<HTMLButtonElement>('button')].find((b) => /^Compare$/.test(b.textContent || '')))
    const sheet = requiredTestValue(mocks.openSheet.mock.calls.at(-1))?.[0]
    if (!sheet) throw new Error('no sheet opened')
    const host = await render(sheet(() => {}))
    await click(host.querySelector<HTMLButtonElement>('button[role="switch"]'))
    expect(setCohortShare).toHaveBeenCalledWith(true)
    expect(S.coach?.share).toEqual({ history: false, notes: true })
  })
})
