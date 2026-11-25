import { requiredTestValue } from '../test-required.ts'
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { parseHTML } from 'linkedom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import CoachChat from './CoachChat.tsx'
import { CONSENT_VERSION } from '../lib/coach.ts' // the consent a fixture grants is the current one, whatever its number
import { effectiveRoutine } from '../lib/history.ts'
import { todayISO } from '../lib/format.ts'

// The chat is where a plan is imported. These pin that the Import button applies the pending
// plan through the store, writes the decision into the thread, and leaves today startable.
const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    pending: null as import('../../../shared/src/coach/pending.ts').PendingProposal | null,
    job: null as null | { id: string; kind: string; state: string; startedAt: number; } | null,
    community: false,
    maxMessageLen: 2200 as number | undefined,
    nav: vi.fn(),
    toast: vi.fn(),
    openSheet: vi.fn(),
    refresh: vi.fn(),

storeSnapshot: () => ({
    S: state.S,
    user: { id: 'u1' },
    ready: true,
    config: { coach: { enabled: true, ...(state.community ? { community: true } : {}) } },
    update: (mut: (state: import('../lib/domain-types.ts').AppState) => void) => mut(requiredTestValue(state.S)),
  }),
uiSnapshot: () => ({ toast: state.toast, openSheet: state.openSheet }),
}


  return state
})

vi.mock('../store/useStore.ts', () => {
  const useStore = (selector: (state: ReturnType<typeof mocks.storeSnapshot>) => unknown) => selector(mocks.storeSnapshot())
  useStore.getState = mocks.storeSnapshot
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const useUI = (selector?: (state: ReturnType<typeof mocks.uiSnapshot>) => unknown) => (selector ? selector(mocks.uiSnapshot()) : mocks.uiSnapshot())
  useUI.getState = mocks.uiSnapshot
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => mocks.nav }))
vi.mock('../lib/coach-api.ts', () => ({
  useCoachStatus: () => ({
    pending: mocks.pending,
    job: mocks.job,
    cap: null,
    loading: false,
    lastError: null,
    last: null,
    refresh: mocks.refresh,
    maxMessageLen: mocks.maxMessageLen,
  }),
  resolvePending: vi.fn(() => Promise.resolve({})),
  refinePlan: vi.fn(() => Promise.resolve({})),
  requestReview: vi.fn(() => Promise.resolve({})),
  requestDebrief: vi.fn(() => Promise.resolve({})),
  cohortStats: vi.fn(() => Promise.resolve({ ok: false, enabled: true, sharing: false })),
  setCohortShare: vi.fn(() => Promise.resolve({ ok: true, sharing: true })),
  JOB_ERRORS: { internal: 'x' },
  ensureAiConsent: vi.fn(() => Promise.resolve(true)),
  isDeclined: (e: { code: string }) => e?.code === 'declined',
  awaitedJob: () => null,
  settleAwaited: vi.fn(),
}))
vi.mock('../sheets.tsx', () => ({ startFlow: vi.fn(), confirmSheet: vi.fn() }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  IS_APPLE: false,
  IS_ANDROID: false,
  BIO: 'biometrics',
}))

let dom: (Window&typeof globalThis)|null, root: import('react-dom/client').Root | null, container: Container|null
const TODAY_WD = new Date(todayISO() + 'T12:00:00').getDay()

const bundle = (week: Record<string, string | undefined>) => ({
  opengym_plan: 1,
  name: 'Coach plan',
  summary: 'a plan',
  week,
  routines: [
    {
      id: 'x1',
      name: 'Full body A',
      emoji: '💪',
      why: 'first',
      ex: [{ id: '0001', sets: 3, reps: 10, mode: 'reps', why: 'because' }],
    },
    { id: 'x2', name: 'Full body B', emoji: '🏋️', ex: [{ id: '0002', sets: 3, reps: 8, mode: 'reps' }] },
  ],
  customEx: [],
})
const everyDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, 'x1']))

const state = (): import('../lib/domain-types.ts').AppState => ({
  unit: 'kg',
  lang: 'en',
  customEx: [],
  workouts: [],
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

async function mount(pending: import('../../../shared/src/coach/pending.ts').PendingProposal | null, job: { id: string; kind: string; state: string; startedAt: number; } | null = null, { community = false, S = state() } = {}) {
  mocks.S = S
  mocks.pending = pending
  mocks.job = job
  mocks.community = community
  installDom()
  await act(async () => {
    requiredTestValue(root).render(React.createElement(CoachChat))
  })
}

const byText = (re: RegExp) => [...requiredTestValue(container).querySelectorAll<HTMLButtonElement>('button')].find((b) => re.test(b.textContent || ''))
async function click(el: HTMLElement|null|undefined) {
  expect(el).toBeTruthy()
  await act(async () => {
    requiredTestValue(el).dispatchEvent(new (requiredTestValue(dom)).Event('click', { bubbles: true }))
  })
}

beforeEach(() => {
  vi.clearAllMocks()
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
})

describe('the Coach chat', () => {
  it('opens with the questionnaire summary and pitches the plan as a card with routine tabs', async () => {
    await mount({ id: 'p1', kind: 'create', bundle: bundle(everyDay) })
    expect(requiredTestValue(container).textContent).toContain('Build muscle')
    expect(requiredTestValue(container).textContent).toContain('3 days a week')
    expect(requiredTestValue(container).querySelectorAll<HTMLElement>('.pcard-tab').length).toBe(2)
    expect(requiredTestValue(container).textContent).toContain('because')
    await click([...requiredTestValue(container).querySelectorAll<HTMLElement>('.pcard-tab')][1])
    expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.pcard-rt-h b')).textContent).toContain('Full body B')
  })

  it('imports the plan through the store, records it in the thread, and leaves today startable', async () => {
    await mount({ id: 'p1', kind: 'create', bundle: bundle(everyDay) })
    await click(byText(/Import this plan/))
    const s = mocks.S
    expect(requiredTestValue(requiredTestValue(s).routines).length).toBe(2)
    expect(requiredTestValue(requiredTestValue(s).week)[TODAY_WD]).toBeTruthy()
    const profile = requiredTestValue(s)
    const todays = effectiveRoutine({
      ...profile,
      routines: requiredTestValue(profile.routines),
      week: requiredTestValue(profile.week),
      dayPlan: requiredTestValue(profile.dayPlan),
      workouts: requiredTestValue(profile.workouts),
    }, todayISO())
    expect(todays && todays.ex.length).toBeGreaterThan(0)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(s).coach).chat).at(-1)).kind).toBe('applied')
    expect(requiredTestValue(requiredTestValue(s).coach).snapshots).toHaveLength(1)
    expect(mocks.refresh).toHaveBeenCalled()
  })

  it('leaves the week alone when the schedule switch is off', async () => {
    await mount({ id: 'p1', kind: 'create', bundle: bundle(everyDay) })
    const sw = requiredTestValue(container).querySelector<HTMLElement>('[role="switch"]')
    expect(requiredTestValue(sw).getAttribute('aria-checked')).toBe('true')
    await click(sw)
    await click(byText(/Import this plan/))
    expect(Object.keys(requiredTestValue(requiredTestValue(mocks.S).week))).toHaveLength(0)
    expect(requiredTestValue(requiredTestValue(mocks.S).routines).length).toBe(2)
  })

  // Full QA 146: "make me 3 routines" in the chat comes back as a plan with no week. The switch
  // was on by default, and importing replaced the whole week with rest days.
  it('keeps the week when the routines asked for in the chat come without one', async () => {
    const S = state()
    S.routines = [{ id: 'old', name: 'Old', ex: [{ id: '0001', sets: 3, reps: 5 }] }]
    S.week = { 1: ['old'], 4: ['old'] }
    await mount({ id: 'p1', kind: 'create', bundle: bundle({}) }, null, { S })
    expect(requiredTestValue(container).querySelector<HTMLElement>('[role="switch"]')).toBeNull()
    expect(requiredTestValue(container).textContent).not.toContain('Use this weekly schedule')
    await click(byText(/Import this plan/))
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['old'], 4: ['old'] })
    expect(requiredTestValue(requiredTestValue(mocks.S).routines).length).toBe(3)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).text).toContain('Your week is unchanged')
  })

  it('shows the typing bubble with an estimate while a job runs, and disables the composer', async () => {
    await mount(null, { id: 'j1', kind: 'create', state: 'running', startedAt: Date.now() })
    expect(requiredTestValue(container).querySelector<HTMLElement>('.typing')).toBeTruthy()
    expect(requiredTestValue(container).textContent).toContain('usually takes')
    expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLTextAreaElement>('.composer textarea')).disabled).toBe(true)
  })

  it("caps the composer at the admin's configured message length, not the old 1000-char default (issue #267)", async () => {
    await mount(null)
    expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLTextAreaElement>('.composer textarea')).getAttribute('maxLength')).toBe('2200')
  })

  it('falls back to 1000 while the status poll has not answered yet', async () => {
    mocks.maxMessageLen = undefined
    try {
      await mount(null)
      expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLTextAreaElement>('.composer textarea')).getAttribute('maxLength')).toBe('1000')
    } finally {
      mocks.maxMessageLen = 2200
    }
  })

  it('applies the accepted subset of a review and logs it', async () => {
    mocks.S = state()
    await mount({
      id: 'r1',
      kind: 'review',
      summary: 's',
      changes: [
        { id: 'a', type: 'week', target: { weekday: 1 }, before: null, after: null, why: 'rest' },
        {
          id: 'b',
          type: 'add-routine',
          target: {},
          before: null,
          after: { name: 'Legs', ex: [{ id: '0001', sets: 3, reps: 10 }] },
          why: 'legs',
        },
      ],
    })
    expect(requiredTestValue(container).querySelectorAll<HTMLElement>('[role="checkbox"]').length).toBe(2)
    await click([...requiredTestValue(container).querySelectorAll<HTMLElement>('[role="checkbox"]')][0]) // drop the week change
    await click(byText(/Apply 1 change/))
    expect(requiredTestValue(requiredTestValue(mocks.S).routines).map((r) => r.name)).toEqual(['Legs'])
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).kind).toBe('applied')
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).log).at(-1)).decisions).toEqual([expect.objectContaining({ status: 'accepted' }), expect.objectContaining({ status: 'rejected' })])
  })

  it('keeps an applied review in the thread as a card that opens the whole proposal', async () => {
    await mount({
      id: 'r1',
      kind: 'review',
      summary: 'a reading',
      changes: [
        { id: 'a', type: 'week', target: { weekday: 1 }, before: null, after: null, why: 'rest' },
        {
          id: 'b',
          type: 'add-routine',
          target: {},
          before: null,
          after: { name: 'Legs', ex: [{ id: '0001', sets: 3, reps: 10 }] },
          why: 'legs',
        },
      ],
    })
    await click([...requiredTestValue(container).querySelectorAll<HTMLElement>('[role="checkbox"]')][0])
    await click(byText(/Apply 1 change/))
    // The decision is in the store; re-render with the proposal gone, as the poll would.
    mocks.pending = null
    await act(async () => {
      requiredTestValue(root).render(React.createElement(CoachChat))
    })
    const recap = requiredTestValue(container).querySelector<HTMLElement>('.recap')
    expect(recap).toBeTruthy()
    expect(requiredTestValue(recap).textContent).toContain('1 accepted · 1 declined')
    expect(requiredTestValue(recap).querySelectorAll<HTMLElement>('.recap-chip.yes').length).toBe(1)
    expect(requiredTestValue(recap).querySelectorAll<HTMLElement>('.recap-chip.no').length).toBe(1)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).ref).toBe(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).log).at(-1)).id)
    await click(recap)
    expect(mocks.openSheet).toHaveBeenCalled()
  })

  it('shows a debrief with its score ring and files it on "Got it"', async () => {
    await mount({
      id: 'd1',
      kind: 'debrief',
      workout: { id: 'w1', name: 'Push', d: '2026-08-29' },
      summary: 'ok',
      score: 8,
      highlights: ['a'],
      watch: [],
      nextTime: ['b'],
    })
    expect(requiredTestValue(container).querySelector<HTMLElement>('.deb-ring')).toBeTruthy()
    expect(requiredTestValue(container).textContent).toContain('Good session')
    expect(requiredTestValue(container).textContent).toContain('What went well')
    expect(requiredTestValue(container).textContent).not.toContain('Worth watching')
    await click(byText(/Got it/))
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).log).at(-1)).kind).toBe('debrief')
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).log).at(-1)).score).toBe(8)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).kind).toBe('debrief')
    expect(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).at(-1)).ref).toBe(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).log).at(-1)).id)
  })

  it('lays the plan’s week out from the day the week is set to start on', async () => {
    const days = () => [...requiredTestValue(container).querySelectorAll<HTMLElement>('.pcard-wd')].map((d) => d.textContent)
    await mount({ id: 'p1', kind: 'create', bundle: bundle({ 0: 'x1', 1: 'x2' }) })
    expect(days()).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'])
    const sunday = state()
    sunday.weekStart = 0
    await mount({ id: 'p1', kind: 'create', bundle: bundle({ 0: 'x1', 1: 'x2' }) }, null, { S: sunday })
    expect(days()).toEqual(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'])
    expect([...requiredTestValue(container).querySelectorAll<HTMLElement>('.pcard-wd.on')].map((d) => d.textContent)).toEqual(['Su', 'Mo'])
  })

  it('offers the quick actions only when nothing is running', async () => {
    await mount(null)
    expect(byText(/Review my training/)).toBeTruthy()
    expect(byText(/Last workout/)).toBeFalsy() // no workout logged yet
    await mount(null, { id: 'j1', kind: 'review', state: 'running', startedAt: Date.now() })
    expect(byText(/Review my training/)).toBeFalsy()
  })

  it('offers the comparison only when the instance allows it', async () => {
    await mount(null)
    expect(byText(/^Compare$/)).toBeFalsy()
    await mount(null, null, { community: true })
    expect(byText(/^Compare$/)).toBeTruthy()
  })
})
