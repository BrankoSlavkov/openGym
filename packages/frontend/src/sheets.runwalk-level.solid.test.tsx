/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// The run/walk ladder (lib/circuit.ts): a finished session that earns the next level used to move
// the routine the moment the run ended, before the workout was saved, so a run that was then
// discarded still counted. The step is now taken with the save, and the end screen says it.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { useCircuit } from './store/useCircuit.ts'
import { finishWorkoutNow } from './sheets.tsx'
import CircuitPlayer from './components/CircuitPlayer.solid.tsx'
import { cleanCircuit, PREP_SEC } from './lib/circuit.ts'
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

// The third session on level 1: finishing it as planned earns level 2.
function intervalCircuit(value: Parameters<typeof cleanCircuit>[0]) {
  const circuit = cleanCircuit(value)
  if (circuit?.mode !== 'intervals') throw new Error('Expected intervals fixture')
  return circuit
}
const third = intervalCircuit({ mode: 'intervals', program: 'runwalk', level: 1, n: 2 })
const rows = (n: number) => Array.from({ length: n }, () => ({ w: 0, sec: requiredTestValue(third).work, done: false }))

function install() {
  const st = clone(DEF)
  st.sound = false
  st.spokenCues = false
  st.routines = [
    {
      id: 'rw',
      name: 'Run/walk',
      ex: [
        {
          id: '0685',
          sets: requiredTestValue(third).rounds,
          mode: 'time',
          sec: requiredTestValue(third).work,
          sg: 'g',
          sgCircuit: { ...third },
        },
      ],
    },
  ]
  st.workouts = []
  st.active = {
    id: 'w-rw',
    d: '2026-11-10',
    start: Date.now(),
    routineIds: ['rw'],
    routineId: 'rw',
    name: 'Run/walk',
    bw: null,
    cur: 0,
    entries: [
      {
        id: '0685',
        rid: 'rw',
        sg: 'g',
        target: {
          mode: 'time',
          sets: requiredTestValue(third).rounds,
          sec: requiredTestValue(third).work,
          sg: 'g',
          sgCircuit: { ...third },
        },
        sets: rows(requiredTestValue(third).rounds),
      },
    ],
  }
  useStore.setState({ S: st, user: null })
}

// The whole session, start to end, as the clock runs it.
function runToTheEnd() {
  const c = useCircuit.getState()
  c.openAt(0)
  c.start()
  vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + 2 * 3600_000)
  useCircuit.getState().tick()
}
const level = () => S().routines[0].ex[0].sgCircuit


// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSolidSheets())
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
  localStorage.clear()
  useCircuit.getState().reset()
  useUI.setState({ sheets: [], timer: null, work: null })
  install()
})
afterEach(() => {
  mounted.splice(0).forEach((r) => interact(() => r.unmount()))
  document.body.innerHTML = ''
  useCircuit.getState().reset()
  vi.useRealTimers()
})

describe('run/walk: the next level comes with the save', () => {
  it('a finished run leaves the routine alone until the workout is saved', () => {
    runToTheEnd()
    const result = useCircuit.getState().result
    expect(requiredTestValue(result).ended).toBe('done')
    // noted on the session, not taken yet
    expect(level()).toMatchObject({ level: 1, n: 2 })
    expect(requiredTestValue(requiredTestValue(S().active).circuits)[0].advance).toMatchObject({
      rid: 'rw',
      sg: 'g',
      to: { level: 2, n: 0 },
    })
    interact(() => finishWorkoutNow())
    expect(level()).toMatchObject({ level: 2, n: 0 })
    // the saved workout keeps its result without the step
    const saved = S().workouts.at(-1)
    expect(requiredTestValue(requiredTestValue(saved).circuits)[0]).toMatchObject({ mode: 'intervals', ended: 'done' })
    expect(requiredTestValue(requiredTestValue(saved).circuits)[0].advance).toBeUndefined()
  })

  it('a discarded workout does not count its run', () => {
    runToTheEnd()
    expect(requiredTestValue(useCircuit.getState().result).ended).toBe('done')
    // Discard (views/Workout.tsx discardNow): the session goes, nothing is saved.
    interact(() =>
      useStore.getState().update((s) => {
        s.active = null
      }),
    )
    expect(level()).toMatchObject({ level: 1, n: 2 })
    expect(S().workouts).toHaveLength(0)
  })

  it('a run stopped early earns nothing, saved or not', () => {
    const c = useCircuit.getState()
    c.openAt(0)
    c.start()
    vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + 60_000)
    useCircuit.getState().tick()
    useCircuit.getState().stop()
    if (useCircuit.getState().ask) useCircuit.getState().finish(0)
    expect(requiredTestValue(requiredTestValue(S().active).circuits)[0].advance).toBeUndefined()
    interact(() => finishWorkoutNow())
    expect(level()).toMatchObject({ level: 1, n: 2 })
  })

  it('the end screen says which level is next', () => {
    runToTheEnd()
    useCircuit.setState({ open: true })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    mounted.push(root)
    interact(() => root.render(() => <CircuitPlayer />))
    const line = host.querySelector<HTMLElement>('[data-level-up]')
    expect(line).toBeTruthy()
    expect(requiredTestValue(line).textContent).toContain('Level 2 next time')
  })

  it('no level line when the session does not finish the level', () => {
    const second = intervalCircuit({ mode: 'intervals', program: 'runwalk', level: 1, n: 1 })
    useStore.getState().update((s) => {
      s.routines[0].ex[0].sgCircuit = { ...second }
      requiredTestValue(requiredTestValue(s.active).entries[0].target).sgCircuit = { ...second }
    })
    runToTheEnd()
    useCircuit.setState({ open: true })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    mounted.push(root)
    interact(() => root.render(() => <CircuitPlayer />))
    expect(host.querySelector<HTMLElement>('[data-level-up]')).toBe(null)
    // the session still counts on the level once saved: 2 of 3
    expect(level()).toMatchObject({ level: 1, n: 1 })
    interact(() => finishWorkoutNow())
    expect(level()).toMatchObject({ level: 1, n: 2 })
  })
})
