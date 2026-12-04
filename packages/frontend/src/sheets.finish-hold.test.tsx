import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Finishing a workout while a timed hold counts down. Discard has stopped the hold since GL!59;
// Finish stopped only the rest timer, so the hold bar (app-wide, App.tsx) went on counting over
// the summary and Home, chimed at zero, and its callback then wrote into a workout that was gone.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { finishWorkout, finishWorkoutSheet } from './sheets.ts'
import { EXDB } from './lib/exercises-data.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const clone = (
  v: Pick<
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
  >,
) => JSON.parse(JSON.stringify(v))
const S = () => useStore.getState().S
const mounted: TestRoot[] = []

// Mounted before the click's own interact(): a render nested inside it lands only once it is over.
function tapInTopSheet(text: string | undefined) {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  const target = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
  expect(target, text).toBeTruthy()
  interact(() => {
    requiredTestValue(target).click()
  })
}

function install(sets: import('./lib/domain-types.ts').SetRow[]) {
  const st = clone(DEF)
  st.active = {
    id: 'fin',
    d: '2026-09-28',
    start: Date.now() - 20 * 60000,
    routineId: null,
    name: 'Core',
    bw: null,
    cur: 0,
    entries: [{ id: EXDB[0].id, target: { mode: 'reps', sets: sets.length, reps: 5, weight: 40 }, sets }],
  }
  useStore.setState({ S: st, user: null })
}

// Shaped like the row's own callback in views/Workout.tsx: it writes what was held into the set.
const holdInto = (set: number) =>
  vi.fn((elapsed) =>
    useStore.getState().update((s) => {
      requiredTestValue(requiredTestValue(s.active).entries[0].sets)[set].sec = elapsed
    }),
  )

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSheets())
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  useUI.setState({ sheets: [], timer: null, work: null })
})
afterEach(() => {
  mounted.splice(0).forEach((r) => interact(() => r.unmount()))
  document.body.innerHTML = ''
  useUI.getState().stopWork()
  vi.useRealTimers()
})

describe('finishing while a timed hold runs', () => {
  it('stops the hold, which then never calls back into the finished workout', () => {
    install([{ w: 40, r: 5, done: true }])
    const held = holdInto(0)
    useUI.getState().startWork(45, 'Plank', held)

    interact(() => finishWorkout())

    expect(S().active).toBeNull()
    expect(S().workouts).toHaveLength(1)
    expect(useUI.getState().work).toBeNull()
    expect(() => vi.advanceTimersByTime(60_000)).not.toThrow()
    expect(held).not.toHaveBeenCalled()
  })

  it('stops it too when the hold is the set left unchecked and Finish early is confirmed', () => {
    install([
      { w: 40, r: 5, done: true },
      { w: 40, r: 5 },
    ])
    const held = holdInto(1)
    useUI.getState().startWork(45, 'Plank', held)

    interact(() => finishWorkout())
    tapInTopSheet('Finish workout')

    expect(S().active).toBeNull()
    expect(useUI.getState().work).toBeNull()
    expect(() => vi.advanceTimersByTime(60_000)).not.toThrow()
    expect(held).not.toHaveBeenCalled()
  })
})

// The header's Finish pill (v1.3.11): a sheet with Finish and save and Discard workout, the
// unchecked-sets warning as its subtitle, and no second question after Finish and save.
describe('the Finish sheet', () => {
  const sheetText = () => {
    const sheet = useUI.getState().sheets.at(-1)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    mounted.push(root)
    interact(() => root.render(sheetNode(requiredTestValue(sheet))))
    return host
  }
  const tapItem = (host: HTMLDivElement, text: string) =>
    interact(() => {
      requiredTestValue(
        [...host.querySelectorAll<HTMLElement>('.menu-item')].find((el) => el.textContent.includes(text)),
      ).click()
    })

  it('all sets done: Finish workout? and a save that needs no confirm', () => {
    install([{ w: 40, r: 5, done: true }])
    interact(() => finishWorkoutSheet({ onDiscard: vi.fn() }))
    const host = sheetText()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Finish workout?')
    expect([...host.querySelectorAll<HTMLElement>('.menu-item .tt')].map((e) => e.textContent)).toEqual([
      'Finish and save',
      'Discard workout',
    ])
    expect(requiredTestValue(host.querySelector<HTMLElement>('.menu-item.danger')).textContent).toContain(
      'Discard workout',
    )
    tapItem(host, 'Finish and save')
    expect(S().active).toBeNull()
    expect(S().workouts).toHaveLength(1)
  })

  it("keeps the early-finish wording as its message, and Discard calls the screen's own discard", () => {
    install([
      { w: 40, r: 5, done: true },
      { w: 40, r: 5 },
      { w: 40, r: 5 },
    ])
    const onDiscard = vi.fn()
    interact(() => finishWorkoutSheet({ onDiscard }))
    const host = sheetText()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Finish early?')
    expect(host.textContent).toContain('2 sets still unchecked. Finish the workout now?')
    tapItem(host, 'Discard workout')
    expect(onDiscard).toHaveBeenCalledOnce()
    expect(S().active).not.toBeNull()
  })

  it('nothing checked: says so', () => {
    install([{ w: 40, r: 5 }])
    interact(() => finishWorkoutSheet({ onDiscard: vi.fn() }))
    const host = sheetText()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Nothing logged yet')
    expect(host.textContent).toContain('You haven’t checked off any sets.')
  })
})
