import { rectFixture } from './dom.test-util.ts'
import type { ActiveEntry, ActiveSession, WorkoutView } from '../lib/domain-types.ts'
import { mediaQueryFixture } from '../browser.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import React from 'react'
import { parseHTML } from 'linkedom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { makeSideSet, type SideRow } from '../lib/workout-model.ts'
import { interactAsync, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

// In list and compact view a superset is one `.wl-unit`, so moving the marker from one member to
// the next does not change which unit is "current": scrolling to `.wl-unit.cur` is a no-op. The
// member rows carry their own refs all the same, so completing a set still brings the next
// member's actionable row into view — the same anchor the cards view gives (issue: supersets no
// longer scroll to where you continue in list/compact, one-sided exercises most visibly).
const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    timer: null,
    work: null,
    startRest: vi.fn(),
    startWork: vi.fn(),
    toast: vi.fn(),
    menuSheet: vi.fn<typeof import('../sheets.tsx').menuSheet>(),
    stopRest: null as null | import('vite-plus/test').Mock<() => void>,
    stopWork: null as null | import('vite-plus/test').Mock<() => void>,
    afterScrollRestore: vi.fn<typeof import('../components/modals/scroll-restore.ts').afterScrollRestore>((fn) => {
      fn()
      return () => {}
    }),
    scrollRestorePending: vi.fn<typeof import('../components/modals/scroll-restore.ts').scrollRestorePending>(() => false),

storeSnapshot: () => ({
    S: state.S,
    user: null,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
  }),
uiSnapshot: () => ({
    timer: state.timer,
    work: state.work,
    startRest: state.startRest,
    stopRest: state.stopRest,
    stopWork: state.stopWork,
    shiftRestOwner: vi.fn(),
    startWork: state.startWork,
    toast: state.toast,
  }),
}
  state.stopRest = vi.fn(() => {
    state.timer = null
  })
  state.stopWork = vi.fn(() => {
    state.work = null
  })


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
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({
  startFlow: vi.fn(),
  exercisePicker: vi.fn(),
  exConfigSheet: vi.fn(),
  exerciseDetailSheet: vi.fn(),
  finishWorkout: vi.fn(),
  finishWorkoutSheet: vi.fn(),
  exitWorkoutEdit: vi.fn(),
  workoutCompleteSheet: vi.fn(),
  confirmSheet: vi.fn(),
  swapActiveWorkoutExercise: vi.fn(),
  menuSheet: mocks.menuSheet,
  barWeightSheet: vi.fn(),
  exerciseNoteSheet: vi.fn(),
  sessionNoteSheet: vi.fn(),
  renameWorkoutSheet: vi.fn(),
  effortPickerSheet: vi.fn(),
  exerciseHistorySheet: vi.fn(),
  addRoutineToSessionSheet: vi.fn(),
}))
vi.mock('../components/Media.tsx', () => ({ default: () => null, Thumb: () => null }))
vi.mock('../components/modals/scroll-restore.ts', () => ({
  afterScrollRestore: mocks.afterScrollRestore,
  scrollRestorePending: mocks.scrollRestorePending,
}))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  IS_APPLE: false,
  IS_ANDROID: false,
  BIO: 'biometrics',
}))

let dom: (Window&typeof globalThis)|null, root: TestRoot | null, container: Container|null

const normal = (id: string, sg?: string|undefined) => ({
  id,
  sg,
  target: { mode: 'reps' as const, sets: 2, reps: 8, weight: 60, restSec: 60 },
  sets: Array.from({ length: 2 }, () => ({ r: 8, w: 60, done: false })),
})
const oneSided = (id: string, sg: string) => ({
  id,
  sg,
  target: { mode: 'reps' as const, side: true, sets: 2, reps: 16, weight: 20, restSec: 60 },
  sets: Array.from({ length: 2 }, () => makeSideSet({ r: 16, w: 20 })),
})

function installDom() {
  const parsed = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  dom = parsed.window
  Object.assign(globalThis, { ["window"]: dom })
  Object.assign(globalThis, { ["document"]: dom.document })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.navigator })
  for (const key of ['HTMLElement', 'Node', 'Element', 'Event', 'Blob']) Object.assign(globalThis, { [key]: Reflect.get(dom, key) })
  dom.Element.prototype.scrollIntoView = vi.fn()
  dom.requestAnimationFrame = (cb) => {
    cb(0)
    return 0
  }
  dom.cancelAnimationFrame = () => {}
  window.matchMedia = () => mediaQueryFixture(false)
  container = document.getElementById('root')
  root = mountRoot(requiredTestValue(container))
}

// The partner member's rows sit below the first member's in the one superset card. We watch the
// element scrollIntoView was called on.
async function mount(entries: ActiveEntry[], cur = 0, view: WorkoutView = 'list') {
  mocks.S = {
    unit: 'kg',
    restSec: 90,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    collapseCompleted: false,
    workouts: [],
    exWeights: {},
    routines: [],
    active: { id: 'active', name: 'Test', start: Date.now(), cur, entries, workoutView: view },
  }
  installDom()
  requiredTestValue(dom).innerHeight = 659
  // Everything on screen by default; a test overrides geometry where it matters.
  requiredTestValue(dom).Element.prototype.getBoundingClientRect = () => rectFixture({ top: 400, left: 0, width: 390, height: 44 })
  await interactAsync(async () => {
    requiredTestValue(root).render(React.createElement(Workout))
  })
}
const rerender = () =>
  interactAsync(async () => {
    requiredTestValue(root).render(React.createElement(Workout))
  })
async function press(button: HTMLElement|null|undefined) {
  expect(button).toBeTruthy()
  await interactAsync(async () => {
    requiredTestValue(button).dispatchEvent(new (requiredTestValue(dom)).Event('click', { bubbles: true }))
  })
}
const watchScrolls = () => {
  const seen: Element[] = []
  requiredTestValue(dom).Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
    seen.push(this)
  })
  return seen
}
const box = (pred: { (l: string): boolean; (l: string): boolean; (l: string): boolean; (l: string): boolean; (arg0: string): unknown }) =>
  [...requiredTestValue(container).querySelectorAll<HTMLElement>('[role="checkbox"]')].find((b) => pred(b.getAttribute('aria-label') || ''))

beforeEach(() => {
  mocks.timer = null
  mocks.work = null
  mocks.afterScrollRestore.mockReset()
  mocks.afterScrollRestore.mockImplementation((fn) => {
    fn()
    return () => {}
  })
  mocks.scrollRestorePending.mockReset()
  mocks.scrollRestorePending.mockImplementation(() => false)
})
afterEach(async () => {
  if (root)
    await interactAsync(async () => {
      requiredTestValue(root).unmount()
    })

  container = null

  root = null
  dom = null
})

for (const view of ['list', 'compact'] as const) {
  describe(`${view} view: a superset scrolls to the next member`, () => {
    it('a normal member completing moves to the partner row', async () => {
      await mount([normal('0025', 'g'), normal('0043', 'g'), normal('0001')], 0, view)
      // The header has a height, so the list feeds it to --whdr-h and the row clears it.
      Object.defineProperty(requiredTestValue(dom).HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get() {
          return this.className?.includes('whdr') && !this.className.includes('whdr-') ? 120 : 0
        },
      })
      const seen = watchScrolls()
      // first member A set 0 — its checkbox is the first on screen
      await press(requiredTestValue(container).querySelector<HTMLElement>('[role="checkbox"]'))
      await rerender()
      expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
      // The list brings the partner's exercise BLOCK (its name first) up under the header, not
      // its set field: you want to see which exercise you are on, then the row.
      const partnerBlock = requiredTestValue(container).querySelector<HTMLElement>('.ss-ex[data-exidx="1"]')
      expect(partnerBlock).toBeTruthy()
      expect(seen).toContain(partnerBlock)
      // Landed under the pinned header, with the header's height fed to --whdr-h so the block's
      // scroll-margin (index.css) clears it rather than hiding behind it.
      expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.workout-list')).style.getPropertyValue('--whdr-h')).toBe('120px')
    })

    it('a one-sided member scrolls to the partner once both sides are ticked', async () => {
      await mount([oneSided('0025', 'g'), normal('0043', 'g'), normal('0001')], 0, view)
      const seen = watchScrolls()
      // A set 0 Left — no advance, no scroll yet
      await press(box((l: string) => /Left/.test(l) && /Set 1/.test(l)))
      await rerender()
      expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(0)
      expect(seen).toHaveLength(0)
      // A set 0 Right — set done, advance to partner B, scroll to B's exercise block (its title)
      await press(box((l: string) => /Right/.test(l) && /Set 1/.test(l)))
      await rerender()
      expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
      const partnerBlock = requiredTestValue(container).querySelector<HTMLElement>('.ss-ex[data-exidx="1"]')
      expect(partnerBlock).toBeTruthy()
      expect(seen).toContain(partnerBlock)
    })

    // The real-session order: rate each side (effort on), so each side tick closes the effort
    // picker, which arms the scroll-restore window. The partner's scroll must survive the wait.
    it('a one-sided member with effort rating still scrolls to the partner', async () => {
      await mount([oneSided('0025', 'g'), normal('0043', 'g'), normal('0001')], 0, view)
      mocks.S = { ...mocks.S, effort: 'rir' }
      await rerender()
      const seen = watchScrolls()
      // Both sides ticked via their checkboxes (ticking is what advances, regardless of effort).
      await press(box((l: string) => /Left/.test(l) && /Set 1/.test(l)))
      await rerender()
      // The restore window is open when the set completes (a sheet closed in the same tap).
      mocks.scrollRestorePending.mockImplementation(() => true)
      const queued: Array<() => void> = []
      mocks.afterScrollRestore.mockImplementation((fn) => {
        queued.push(fn)
        return () => {}
      })
      await press(box((l: string) => /Right/.test(l) && /Set 1/.test(l)))
      await rerender()
      expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
      expect(queued).toHaveLength(1)
      // Another write lands before the wait is over (the store clones state, re-keying refs).
      mocks.storeSnapshot().update((s) => {
        requiredTestValue(requiredTestValue(s.active).entries[1].sets)[0].w = 62.5
      })
      await rerender()
      await interactAsync(async () => {
        queued[0]()
      })
      const partnerBlock = requiredTestValue(container).querySelector<HTMLElement>('.ss-ex[data-exidx="1"]')
      expect(seen).toContain(partnerBlock)
    })
  })
}
