import { requiredTestValue } from '../test-required.ts'
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { parseHTML } from 'linkedom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import CoachChat from './CoachChat.tsx'
import { CONSENT_VERSION } from '../lib/coach.ts' // the consent a fixture grants is the current one, whatever its number
// Loaded up front: coach-api.ts imports it on first use, and a cold load (transform, file reads)
// outlasted `flush` below on a fast runner (Node 22 on CI), so the first ask was not in yet.
import '../lib/coach-demo.ts'

// The demo Coach's failure state, end to end. Every other CoachChat test mocks lib/coach-api.ts;
// this one runs the real thing with DEMO forced on, so the chain under test is exactly what the
// GitHub Pages build ships: a builder throws inside lib/coach-demo.js's timer → demoStatus()
// reports `lastError` → useCoachStatus hands it over on the next poll → the job-ended effect
// writes an error line into the thread, and the next request is taken rather than 409'd.
// Before the catch in coach-demo.ts the job stayed 'running' for ever and the demo Coach was
// bricked until the page was reloaded.
const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, nav: vi.fn(), toast: vi.fn(), openSheet: vi.fn() ,
storeSnapshot: () => ({
    S: state.S,
    user: { id: 'u1' },
    ready: true,
    config: { coach: { enabled: true } },
    update: (mut: (state: import('../lib/domain-types.ts').AppState) => void) => mut(requiredTestValue(state.S)),
  }),
uiSnapshot: () => ({ toast: state.toast, openSheet: state.openSheet }),
}


  return state
})

vi.mock('../store/useStore.ts', () => {
  const useStore = (selector: (state: ReturnType<typeof mocks.storeSnapshot>) => unknown) => selector(mocks.storeSnapshot())
  useStore.getState = mocks.storeSnapshot // coach-api.ts reads S() from here in demo mode
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const useUI = (selector?: (state: ReturnType<typeof mocks.uiSnapshot>) => unknown) => (selector ? selector(mocks.uiSnapshot()) : mocks.uiSnapshot())
  useUI.getState = mocks.uiSnapshot
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => mocks.nav }))
vi.mock('../lib/demo.ts', () => ({ DEMO: true, DEMO_SEEDED: 'gym_demo_seeded_v1', REPO: '' }))
vi.mock('../sheets.tsx', () => ({ startFlow: vi.fn(), confirmSheet: vi.fn() }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  IS_APPLE: false,
  IS_ANDROID: false,
  BIO: 'biometrics',
}))

const DELAY = 2200 // coach-demo.ts's thinking time
const POLL_MS = 3000 // coach-api.ts's cadence while a job is in flight

let dom: (Window&typeof globalThis)|null, root: import('react-dom/client').Root | null, container: Container|null

function installDom() {
  const parsed = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  dom = parsed.window
  Object.assign(globalThis, { ["window"]: dom })
  Object.assign(globalThis, { ["document"]: dom.document })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.navigator })
  for (const key of ['HTMLElement', 'Node', 'Element', 'Event', 'Blob']) Object.assign(globalThis, { [key]: Reflect.get(dom, key) })
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  container = document.getElementById('root')
  root = createRoot(requiredTestValue(container))
}

const chip = (re: RegExp) => [...requiredTestValue(container).querySelectorAll<HTMLElement>('.qchip')].find((b) => re.test(b.textContent || ''))
async function click(el: HTMLElement|undefined) {
  expect(el).toBeTruthy()
  await act(async () => {
    requiredTestValue(el).dispatchEvent(new (requiredTestValue(dom)).Event('click', { bubbles: true }))
    await flush()
  })
}
// Microtasks only: the dynamic import of coach-demo.ts and the status refresh both settle here.
const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}
const settle = async () => {
  await act(async () => {
    await flush()
  })
}
const elapse = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
    await flush()
  })
}

// A workout the chat can list (it reads `d` and `name` only) but the debrief builder cannot
// read: `entries` throws the moment buildDebrief touches it, inside the demo's timer.
const brokenWorkout = () => ({
  id: 'w1',
  name: 'Push Day',
  d: '2026-09-01',
  get entries(): never {
    throw new Error('boom')
  },
})
const state = (): import('../lib/domain-types.ts').AppState => ({
  unit: 'kg',
  lang: 'en',
  customEx: [],
  workouts: [brokenWorkout()],
  bodyweight: [],
  exWeights: {},
  dayPlan: {},
  routines: [],
  week: {},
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
})

beforeEach(() => {
  vi.clearAllMocks()
  // Only what the demo and the poll use. Module loading and React's scheduler stay on real clocks.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})
afterEach(async () => {
  if (root) {
    await act(async () => {
      requiredTestValue(root).unmount()
    })

  }
  container = null
  root = null
  dom = null
  vi.useRealTimers()
})

describe('the demo Coach failing inside its timer', () => {
  it('ends as an error line in the thread, and the next request is taken', async () => {
    mocks.S = state()
    installDom()
    await act(async () => {
      requiredTestValue(root).render(React.createElement(CoachChat))
    })
    await settle()
    // coach-api imports the demo on first use; a cold load is file I/O, which twenty microtasks
    // do not wait for, so the request would still be in flight when the first line is read.
    await import('../lib/coach-demo.ts')

    await click(chip(/Last workout/))
    expect(mocks.toast).not.toHaveBeenCalled() // the request was accepted
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).toMatchObject({
      role: 'user',
      kind: 'text',
      text: 'How did my Push Day session go?',
    })
    const lines = requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).length

    await elapse(DELAY) // the builder throws in here
    await elapse(POLL_MS) // the poll sees the job gone
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).chat).toHaveLength(lines + 1)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).toMatchObject({
      role: 'coach',
      kind: 'error',
      text: 'The Coach couldn’t read your training data.',
    })
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).timings).toHaveLength(1) // the effect ran once, as for a real job

    // Not bricked: a second ask goes through instead of "already thinking".
    await click(chip(/Last workout/))
    expect(mocks.toast).not.toHaveBeenCalled()
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).toMatchObject({ role: 'user', kind: 'text' })
    await elapse(DELAY)
    await elapse(POLL_MS) // drain it, so nothing is left running
  })
})
