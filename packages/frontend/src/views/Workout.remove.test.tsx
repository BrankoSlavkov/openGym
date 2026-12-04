import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from '../components/sheets/sheets-lazy.ts'
import { removeActiveExercise } from './workout/set-ops.ts'
import { workoutView } from './workout/workout-screen.test-util.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'
import { sheetNode } from '../components/sheets/top-sheet.test-util.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))

const clone = (
  value:
    | Pick<
        ProfileState,
        | 'week'
        | 'rotation'
        | 'unit'
        | 'restSec'
        | 'restPauseSec'
        | 'sound'
        | 'soundOnSilent'
        | 'timerFlash'
        | 'timedSetOvertime'
        | 'keepAwake'
        | 'theme'
        | 'accent'
        | 'body'
        | 'targetW'
        | 'rateGoal'
        | 'bodyweight'
        | 'routines'
        | 'dayPlan'
        | 'dayNotes'
        | 'dayForm'
        | 'measurements'
        | 'measurementEnabled'
        | 'customMeasurements'
        | 'measureUnit'
        | 'queue'
        | 'scheduleMode'
        | 'programmes'
        | 'programme'
        | 'exWeights'
        | 'workouts'
        | 'active'
        | 'customEx'
        | 'gifSize'
        | 'heatmapMetric'
        | 'volumeWarmups'
        | 'volumeBodyweight'
        | 'workoutView'
        | 'collapseCompleted'
        | 'exerciseView'
        | 'wc'
        | 'hints'
        | 'reminder'
        | 'effort'
        | 'equipProfiles'
        | 'activeEquipId'
        | 'equipFilterOn'
        | 'exNotes'
        | 'exAliases'
        | 'exShownName'
        | 'favEx'
        | 'weekStart'
        | 'wdec'
        | 'speedUnit'
        | 'barWeights'
        | 'plates'
        | 'loadKind'
        | 'dbLoad'
        | 'dumbbells'
        | 'stackWeights'
        | 'exUnit'
        | 'showWeightCard'
        | 'weighIn'
        | 'connStatus'
        | 'shareMap'
        | 'shareHide'
        | 'connLocal'
        | 'startFrom'
        | 'warmupAuto'
        | 'lastFrom'
        | 'progDefault'
        | 'logRef'
        | 'balanceTemplate'
        | 'balanceOverrides'
      >
    | { id: string; d: string; entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[] }[],
) => JSON.parse(JSON.stringify(value))
const entry = (id: string, sg?: string | undefined) => ({
  id,
  ...(sg ? { sg } : {}),
  target: { sets: 1, reps: 1 },
  sets: [{ w: 0, r: 1, done: false }],
})

let root: TestRoot | null
let container: HTMLElementTagNameMap['div'] | null
let sheetRoot: TestRoot | null
let sheetContainer: HTMLElementTagNameMap['div'] | null

function setActive(
  entries: {
    target: { sets: number; reps: number }
    sets: { w: number; r: number; done: boolean }[]
    sg?: string | undefined
    id: string
  }[],
  cur = 0,
) {
  const S = clone(DEF)
  S.wc = { ...S.wc, exerciseButtons: true } // the removal button is opt-in now; the menu path is covered in Workout.test.tsx
  S.active = {
    id: 'remove-test',
    d: '2026-08-11',
    start: Date.now(),
    routineId: null,
    name: 'Remove test',
    bw: null,
    cur,
    entries,
  }
  useStore.setState({ S, user: null })
}

function renderWorkout(
  entries: {
    target: { sets: number; reps: number }
    sets: { w: number; r: number; done: boolean }[]
    sg?: string | undefined
    id: string
  }[],
) {
  setActive(entries)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = mountRoot(container)
  void interact(() => requiredTestValue(root).render(workoutView()))
}

function removeButton() {
  return [...requiredTestValue(container).querySelectorAll<HTMLButtonElement>('button')].find((button) =>
    button.textContent.includes('Remove exercise'),
  )
}

function renderTopSheet() {
  if (sheetRoot) void interact(() => requiredTestValue(sheetRoot).unmount())
  if (sheetContainer) sheetContainer.remove()
  const sheet = useUI.getState().sheets.at(-1)
  expect(sheet).toBeTruthy()
  sheetContainer = document.createElement('div')
  document.body.appendChild(sheetContainer)
  sheetRoot = mountRoot(sheetContainer)
  void interact(() => requiredTestValue(sheetRoot).render(sheetNode(requiredTestValue(sheet))))
  return sheetContainer
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
  useStore.setState({ S: clone(DEF), user: null })

  container = null

  root = null
  sheetRoot = null
  sheetContainer = null
})

afterEach(() => {
  if (sheetRoot) void interact(() => requiredTestValue(sheetRoot).unmount())
  if (sheetContainer) sheetContainer.remove()
  if (root) void interact(() => requiredTestValue(root).unmount())
  if (container) requiredTestValue(container).remove()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  vi.clearAllTimers()
  vi.useRealTimers()
})

// The Solid sheets come in a chunk of their own: loaded first, a sheet is on the stack as its opener returns.
beforeAll(() => loadSheets())

describe('active-session exercise removal', () => {
  it('disables removal for the whole duration of a timed hold', () => {
    renderWorkout([entry('1001')])
    expect(removeButton()).toBeTruthy()
    expect(requiredTestValue(removeButton()).disabled).toBe(false)

    interact(() => useUI.getState().startWork(30, 'Hold', vi.fn()))

    expect(requiredTestValue(removeButton()).disabled).toBe(true)
  })

  it('cancels a pending timed callback before indexes shift and cleans a one-member group', () => {
    setActive([entry('1001', 'sg-1'), entry('1002', 'sg-1'), entry('1003')], 1)
    expect(requiredTestValue(useStore.getState().S.active).cur).toBe(1)
    const wrongWrite = vi.fn((elapsed) => {
      useStore.getState().update((s) => {
        requiredTestValue(requiredTestValue(s.active).entries[0].sets)[0].sec = elapsed
      })
    })
    useUI.getState().startWork(5, 'Hold', wrongWrite)

    removeActiveExercise(0)
    vi.advanceTimersByTime(10_000)

    const active = useStore.getState().S.active
    expect(useUI.getState().work).toBeNull()
    expect(wrongWrite).not.toHaveBeenCalled()
    expect(requiredTestValue(active).entries.map((e) => e.id)).toEqual(['1002', '1003'])
    expect(requiredTestValue(active).cur).toBe(0)
    expect(requiredTestValue(active).entries[0].sg).toBeUndefined()
    expect(requiredTestValue(requiredTestValue(active).entries[0].sets)[0].sec).toBeUndefined()
  })

  it('cancels a running rest countdown when the exercise it belongs to is removed', () => {
    setActive([entry('1001'), entry('1002')], 0)
    useUI.getState().startRest(90, 0)
    expect(useUI.getState().timer).not.toBeNull()

    interact(() => {
      removeActiveExercise(0)
    })

    expect(useUI.getState().timer).toBeNull()
    expect(requiredTestValue(useStore.getState().S.active).entries.map((e) => e.id)).toEqual(['1002'])
  })

  it('keeps a rest countdown that belongs to another exercise, re-pointed at it', () => {
    setActive([entry('1001'), entry('1002'), entry('1003')], 1)
    useUI.getState().startRest(90, 1)

    interact(() => {
      removeActiveExercise(0)
    })
    expect(useUI.getState().timer?.forIdx).toBe(0)
    expect(requiredTestValue(useStore.getState().S.active).entries.map((e) => e.id)).toEqual(['1002', '1003'])

    interact(() => {
      removeActiveExercise(1)
    })
    expect(useUI.getState().timer?.forIdx).toBe(0)
    expect(requiredTestValue(useStore.getState().S.active).entries.map((e) => e.id)).toEqual(['1002'])

    interact(() => {
      removeActiveExercise(0)
    })
    expect(useUI.getState().timer).toBeNull()
  })

  it('leaves a rest countdown without a known owner running', () => {
    setActive([entry('1001'), entry('1002')], 0)
    useUI.getState().startRest(90)

    interact(() => {
      removeActiveExercise(0)
    })
    expect(useUI.getState().timer).not.toBeNull()
  })

  it('does not mutate before confirmation, leaves state unchanged on Cancel, and removes on Confirm', () => {
    renderWorkout([entry('1001'), entry('1002')])

    void interact(() => requiredTestValue(removeButton()).click())
    expect(requiredTestValue(useStore.getState().S.active).entries.map((e) => e.id)).toEqual(['1001', '1002'])

    let dialog = renderTopSheet()
    const cancel = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Cancel',
    )
    interact(() => requiredTestValue(cancel).click())
    expect(requiredTestValue(useStore.getState().S.active).entries.map((e) => e.id)).toEqual(['1001', '1002'])

    void interact(() => requiredTestValue(removeButton()).click())
    dialog = renderTopSheet()
    const confirm = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Remove',
    )
    interact(() => requiredTestValue(confirm).click())
    expect(requiredTestValue(useStore.getState().S.active).entries.map((e) => e.id)).toEqual(['1002'])
  })

  it('uses the selected superset member occurrence rather than its exercise id', () => {
    renderWorkout([entry('1001', 'pair'), entry('1001', 'pair'), entry('1002')])
    useStore.getState().update((s) => {
      Object.assign(requiredTestValue(requiredTestValue(s.active).entries[0].target), { marker: 'keep-first' })
      Object.assign(requiredTestValue(requiredTestValue(s.active).entries[1].target), { marker: 'remove-second' })
    }, false)

    void interact(() => requiredTestValue(removeButton()).click())
    const chooser = renderTopSheet()
    const choices = [...chooser.querySelectorAll<HTMLElement>('.item')]
    expect(choices).toHaveLength(2)
    void interact(() => choices[1].click())

    const dialog = renderTopSheet()
    const confirm = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Remove',
    )
    interact(() => requiredTestValue(confirm).click())

    const active = useStore.getState().S.active
    expect(requiredTestValue(active).entries.map((e) => e.id)).toEqual(['1001', '1002'])
    expect(Reflect.get(requiredTestValue(requiredTestValue(active).entries[0].target), 'marker')).toBe('keep-first')
    expect(requiredTestValue(active).entries[0].sg).toBeUndefined()
  })

  it('hides the remove control for an empty freestyle session', () => {
    renderWorkout([])
    expect(removeButton()).toBeUndefined()
  })
})

describe('remove-exercise edge cases', () => {
  it('removing the last remaining exercise leaves an empty, coherent session', () => {
    setActive([entry('a')], 0)
    interact(() => {
      removeActiveExercise(0)
    })
    const A = useStore.getState().S.active
    expect(requiredTestValue(A).entries).toHaveLength(0)
    expect(requiredTestValue(A).cur).toBe(0)
  })

  it('removing one half of a two-member superset dissolves the group', () => {
    setActive([entry('a', 'g1'), entry('b', 'g1'), entry('c')], 0)
    interact(() => {
      removeActiveExercise(1)
    })
    const A = useStore.getState().S.active
    expect(requiredTestValue(A).entries.map((e) => e.id)).toEqual(['a', 'c'])
    // A superset of one is not a superset.
    expect(requiredTestValue(A).entries[0].sg).toBeUndefined()
  })

  it('removing an entry below the active one keeps cur on the same exercise', () => {
    setActive([entry('a'), entry('b'), entry('c')], 2)
    interact(() => {
      removeActiveExercise(0)
    })
    const A = useStore.getState().S.active
    expect(requiredTestValue(A).entries.map((e) => e.id)).toEqual(['b', 'c'])
    expect(requiredTestValue(A).entries[requiredTestValue(requiredTestValue(A).cur)].id).toBe('c')
  })

  it('persists the shortened active session for reload without changing completed history', () => {
    const first = entry('same')
    Object.assign(first.target, { marker: 'keep-first' })
    const second = entry('same')
    Object.assign(second.target, { marker: 'remove-second' })
    setActive([first, second, entry('other')], 1)
    const workouts = [
      { id: 'completed', d: '2026-08-10', entries: [{ id: 'same', sets: [{ w: 42, r: 5, done: true }] }] },
    ]
    useStore.setState((state) => ({ S: legacyProfileFixture({ ...state.S, workouts: clone(workouts) }) }))

    interact(() => {
      removeActiveExercise(1)
    })

    const persisted = JSON.parse(requiredTestValue(localStorage.getItem('gym_state_v1')))
    expect(persisted.workouts).toEqual(workouts)
    expect(persisted.active.entries.map((e: { id: string }) => e.id)).toEqual(['same', 'other'])
    expect(persisted.active.entries[0].target.marker).toBe('keep-first')
    expect(persisted.active.cur).toBe(1)

    useStore.setState({ S: Object.assign(clone(DEF), persisted), user: null })
    expect(requiredTestValue(useStore.getState().S.active).entries.map((e) => e.id)).toEqual(['same', 'other'])
    expect(useStore.getState().S.workouts).toEqual(workouts)
  })
})
