import { requiredTestValue } from '../test-required.ts'
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { parseHTML } from 'linkedom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'

// This suite pins down the superset stepper regression: one tap on a +/- button must move the
// value by exactly one step. The bug was a stale closure — in a superset both ExerciseBlock
// instances share the same store subscription, so updating one member's field re-renders the
// partner and replaces the render-time `s` snapshot the button handler had closed over. The
// fix reads the current value from the store at call time. The mocked `update` below clones the
// whole state on every write (structuredClone), which is exactly what invalidates those
// snapshots, so this environment reproduces the original two-taps-per-increment behaviour.
const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    startRest: vi.fn(),
    stopRest: vi.fn(),
    stopWork: vi.fn(),
    toast: vi.fn(),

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
    timer: null,
    work: null,
    startRest: state.startRest,
    stopRest: state.stopRest,
    stopWork: state.stopWork,
    shiftRestOwner: vi.fn(),
    startWork: vi.fn(),
    toast: state.toast,
  }),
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
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({
  startFlow: vi.fn(),
  exercisePicker: vi.fn(),
  exConfigSheet: vi.fn(),
  exerciseDetailSheet: vi.fn(),
  finishWorkout: vi.fn(),
  finishWorkoutSheet: vi.fn(),
  workoutCompleteSheet: vi.fn(),
  confirmSheet: vi.fn(),
  swapActiveWorkoutExercise: vi.fn(),
  barWeightSheet: vi.fn(),
  exerciseNoteSheet: vi.fn(),
  sessionNoteSheet: vi.fn(),
  renameWorkoutSheet: vi.fn(),
}))
vi.mock('../components/Media.tsx', () => ({ default: () => null }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  IS_APPLE: false,
  IS_ANDROID: false,
  BIO: 'biometrics',
}))

let dom: (Window&typeof globalThis)|null
let root: import('react-dom/client').Root | null
let container: Container|null

function exercise(id: string, sets: boolean[], extra = {}) {
  return {
    id,
    target: { mode: 'reps', reps: 5, weight: 60, bodyweight: false },
    sets: sets.map((done: boolean) => ({ w: 60, r: 5, done })),
    ...extra,
  }
}

function workout(entries: import('../lib/domain-types.ts').ActiveEntry[], cur = 0): import('../lib/domain-types.ts').AppState {
  return {
    unit: 'kg',
    restSec: 90,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    exWeights: {},
    routines: [],
    active: { id: 'active', name: 'Test workout', start: Date.now(), cur, entries },
  }
}

function installDom() {
  const parsed = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  dom = parsed.window
  Object.assign(globalThis, { ["window"]: dom })
  Object.assign(globalThis, { ["document"]: dom.document })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.navigator })
  for (const key of ['HTMLElement', 'Node', 'Element', 'Event', 'Blob']) Object.assign(globalThis, { [key]: Reflect.get(dom, key) })
  dom.Element.prototype.scrollIntoView = vi.fn()
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  container = document.getElementById('root')
  root = createRoot(requiredTestValue(container))
}

async function mount(entries: import('../lib/domain-types.ts').ActiveEntry[], cur = 0) {
  mocks.S = workout(entries, cur)
  installDom()
  await act(async () => {
    requiredTestValue(root).render(React.createElement(Workout))
  })
}

async function unmount() {
  if (!root) return
  await act(async () => {
    requiredTestValue(root).unmount()
  })

  container = null

  root = null
  dom = null
}

// The +/- controls live in `.stp` cells, one per editable column. For a plain reps set the
// order is [weight, reps]; this returns the Increase/Decrease button for a given column of a
// given set row inside a given exercise block (addressed by its data-exidx wrapper).
function stepperButton(exidx: number, setRow: number, col: number, direction: string) {
  const block = requiredTestValue(container).querySelector<HTMLElement>(`[data-exidx="${exidx}"]`)
  expect(block).toBeTruthy()
  const row = requiredTestValue(block).querySelectorAll<HTMLElement>('.setrow')[setRow]
  expect(row).toBeTruthy()
  const cell = row.querySelectorAll<HTMLElement>('.stp')[col]
  expect(cell).toBeTruthy()
  return cell.querySelector<HTMLButtonElement>(`button[aria-label*=": ${direction}"]`)
}

async function tap(button: HTMLElement|null) {
  expect(button).toBeTruthy()
  await act(async () => {
    requiredTestValue(button).dispatchEvent(new (requiredTestValue(dom)).Event('click', { bubbles: true }))
  })
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(async () => {
  await unmount()
})

describe('superset stepper — one tap moves one step', () => {
  // Weight steps by 2.5. A single tap on the first exercise of a superset must land on 62.5,
  // not stay at 60 waiting for a second tap.
  it('increments a superset member weight by one step per tap', async () => {
    await mount([exercise('press', [false], { sg: 'group' }), exercise('row', [false], { sg: 'group' })])

    await tap(stepperButton(0, 0, 0, 'Increase'))

    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).active).entries[0].sets)[0].w).toBe(62.5)
  })

  // Reps step by 1 and do not cascade, so they isolate the stepper from weight's carry-through.
  // Three taps must reach 8 (5 -> 6 -> 7 -> 8); the stale closure made every tap after the
  // first re-apply against last render's value, so the count would lag behind the taps.
  it('advances reps by exactly one per tap across repeated taps', async () => {
    await mount([exercise('press', [false], { sg: 'group' }), exercise('row', [false], { sg: 'group' })])

    await tap(stepperButton(0, 0, 1, 'Increase'))
    await tap(stepperButton(0, 0, 1, 'Increase'))
    await tap(stepperButton(0, 0, 1, 'Increase'))

    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).active).entries[0].sets)[0].r).toBe(8)
  })

  // The partner exercise shares the subscription that gets replaced on every write. Tapping its
  // stepper after the first exercise has already been bumped must still act on the partner's own
  // current value, not a snapshot from before the clone.
  it('steps the partner exercise correctly after the first member was changed', async () => {
    await mount([exercise('press', [false], { sg: 'group' }), exercise('row', [false], { sg: 'group' })])

    await tap(stepperButton(0, 0, 1, 'Increase'))
    await tap(stepperButton(1, 0, 1, 'Increase'))

    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).active).entries[0].sets)[0].r).toBe(6)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).active).entries[1].sets)[0].r).toBe(6)
  })

  // Decrement walks the same path and must not undershoot or need a double tap either.
  it('decrements a superset member weight by one step per tap', async () => {
    await mount([exercise('press', [false], { sg: 'group' }), exercise('row', [false], { sg: 'group' })])

    await tap(stepperButton(0, 0, 0, 'Decrease'))

    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).active).entries[0].sets)[0].w).toBe(57.5)
  })
})
