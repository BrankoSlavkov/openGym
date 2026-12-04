import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// #592: an exercise added during a routine's session is offered to that routine on the finish
// summary. One tap adds it; closing the summary without the tap leaves the routine as it was.
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { finishWorkoutNow } from './sheets.ts'
import { interact, interactAsync, mountRoot, type TestRoot, type Container } from './test-mount.ts'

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
let host: HTMLElementTagNameMap['div']

function renderTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
}
// The photo section asks the media store whether it can keep files; let that answer land.
const settle = () => interactAsync(async () => {})
const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

function install(entries: import('./lib/domain-types.ts').WorkoutEntry[]) {
  const st = clone(DEF)
  st.routines = [{ id: 'r1', name: 'Push A', ex: [{ id: '0025', sets: 1, reps: 5, weight: 60 }] }]
  st.active = {
    id: 'fin',
    d: '2026-09-28',
    start: Date.now() - 20 * 60000,
    routineIds: ['r1'],
    routineId: 'r1',
    name: 'Push A',
    bw: null,
    cur: 0,
    entries,
  }
  useStore.setState({ S: st, user: null })
}
const bench = { id: '0025', rid: 'r1', target: { sets: 1, reps: 5, weight: 60 }, sets: [{ w: 60, r: 5, done: true }] }
const raise = {
  id: '0334',
  rid: 'r1',
  addedInSession: true,
  target: { sets: 2, reps: 12, weight: 8 },
  sets: [
    { w: 8, r: 12, done: true },
    { w: 8, r: 12, done: true },
  ],
}

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSheets())
beforeEach(() => {
  localStorage.clear()
  useUI.setState({ sheets: [], timer: null, work: null })
})
afterEach(() => {
  mounted.splice(0).forEach((r) => interact(() => r.unmount()))
  document.body.innerHTML = ''
})

describe('finish summary: keep an added exercise in the routine', () => {
  it('offers it, and one tap adds it with the setup of the session', async () => {
    install([structuredClone(bench), structuredClone(raise)])
    interact(() => finishWorkoutNow())
    renderTopSheet()
    await settle()
    expect(host.querySelector<HTMLElement>('[data-keep-in-routine]')).toBeTruthy()
    // Nothing changed yet: the offer is only an offer.
    expect(S().routines[0].ex.map((x) => x.id)).toEqual(['0025'])
    void interact(() => requiredTestValue(button('Add it to “Push A”')).click())
    expect(S().routines[0].ex.map((x) => x.id)).toEqual(['0025', '0334'])
    expect(S().routines[0].ex[1]).toMatchObject({ sets: 2, reps: 12, weight: 8 })
    expect(host.textContent).toContain('Added to “Push A”')
    // The saved workout carries no trace of the marker.
    expect(JSON.stringify(S().workouts.at(-1))).not.toContain('addedInSession')
  })

  it('says nothing when the session added nothing', async () => {
    install([structuredClone(bench)])
    interact(() => finishWorkoutNow())
    renderTopSheet()
    await settle()
    expect(host.querySelector<HTMLElement>('[data-keep-in-routine]')).toBeNull()
  })
})
