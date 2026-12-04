import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Forward compatibility with a newer exercise catalogue. v1.4.0 brings thousands of exercise ids
// this build's dataset (lib/exercises-data.ts) has never heard of, and a phone still on this
// version syncs with a server that already holds them: routines, the week, the running session,
// the history, favourites, PRs and per-exercise settings can all name one. Every view has to draw
// such an entry (exOr's "Unknown exercise" placeholder, or the bare id) instead of throwing, and
// nothing may drop or rewrite it: once the app updates, the same id is a real exercise again.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { DEF, useStore, restoredStateFor, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { EXIDX, exOr } from './lib/exercises.ts'
import { mergeStates } from './lib/sync-merge.ts'
import { todayISO } from './lib/format.ts'
import { beginWorkout, exerciseDetailSheet, exerciseHistorySheet, workoutDetailSheet, finishWorkout } from './sheets.ts'
import { createComponent } from 'solid-js'
import Home from './views/Home.tsx'
import Plan from './views/Plan.tsx'
import RoutineEdit from './views/RoutineEdit.tsx'
import { workoutView } from './views/workout/workout-screen.test-util.ts'
import History from './views/History.tsx'
import Stats from './views/Stats.tsx'
import Library from './views/Library.tsx'
import StructuralBalance from './views/StructuralBalance.tsx'
import type { AppState } from './lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

vi.mock('./lib/sound.ts', () => ({
  beep: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
  restOver: vi.fn(),
}))
vi.mock('./lib/api.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./lib/api.ts')>()),
  api: vi.fn(() => Promise.resolve({})),
  beacon: vi.fn(),
}))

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
// An id no catalogue of this build knows: v1.3.11 shipped this test with '4321', which v1.4.0 made a
// real exercise, so it has to be one past every id the pack can have.
const UNK = '99999'
const SQUAT = '0043' // barbell full squat, one this build does know
const DAY = 86400000

const done = (w: number, r: number) => ({ w, r, done: true })
const past = (
  n: number,
  entries: {
    id: string
    target: { id: string; mode: string; sets: number; reps: number }
    sets: { w: number; r: number; done: boolean }[]
  }[],
) => ({
  id: 'w' + n,
  d: new Date(Date.now() - n * 7 * DAY).toISOString().slice(0, 10),
  start: Date.now() - n * 7 * DAY,
  end: Date.now() - n * 7 * DAY + 3600000,
  name: 'Push',
  vol: 0,
  prs: n === 1 ? [UNK] : [],
  routineIds: ['r1'],
  entries,
})
const pastEntries = (w: number) => [
  { id: UNK, target: { id: UNK, mode: 'reps', sets: 2, reps: 8 }, sets: [done(w, 8), done(w, 8)] },
  { id: SQUAT, target: { id: SQUAT, mode: 'reps', sets: 2, reps: 5 }, sets: [done(100, 5), done(100, 5)] },
]
const activeEntries = () => [
  {
    id: UNK,
    target: { id: UNK, mode: 'reps', sets: 2, reps: 8, weight: 50 },
    sets: [
      { w: 50, r: 8, done: true },
      { w: 50, r: 8, done: false },
    ],
  },
  {
    id: SQUAT,
    target: { id: SQUAT, mode: 'reps', sets: 1, reps: 5, weight: 100 },
    sets: [{ w: 100, r: 5, done: false }],
  },
]

function seed(
  view: string = 'cards',
  extra: {
    rotation?: { id: string; sequence: string[]; label: string }
    queue?: { ids: string[]; since: number; startsOn: string; label: string; rotationId: string }
    scheduleMode?: string
    active?: null
  } = {},
) {
  const S = clone(DEF)
  Object.assign(S, {
    unit: 'kg',
    weighIn: false,
    routines: [
      {
        id: 'r1',
        name: 'Push',
        emoji: null,
        ex: [
          { id: UNK, mode: 'reps', sets: 3, reps: 8, weight: 50 },
          { id: SQUAT, mode: 'reps', sets: 3, reps: 5, weight: 100 },
        ],
      },
    ],
    week: { 0: ['r1'], 1: ['r1'], 2: ['r1'], 3: ['r1'], 4: ['r1'], 5: ['r1'], 6: ['r1'] },
    dayPlan: { [todayISO()]: 'r1' },
    workouts: [past(1, pastEntries(55)), past(2, pastEntries(50))],
    favEx: [UNK, SQUAT],
    exWeights: { [UNK]: { w: 55, d: '2026-09-01' } },
    exNotes: { [UNK]: 'seat 4' },
    barWeights: { [UNK]: 15 },
    active: {
      id: 'a1',
      d: todayISO(),
      start: Date.now(),
      routineIds: ['r1'],
      name: 'Push',
      bw: null,
      cur: 0,
      entries: activeEntries(),
      workoutView: view,
    },
    ...extra,
  })
  useStore.setState({ S, user: null })
}

// Every place the seed put the id, read back from whatever copy is handed in.
function expectKept(S: AppState | null, { active = true } = {}) {
  expect(
    requiredTestValue(
      requiredTestValue(requiredTestValue(S).routines).find((r: { id: string }) => r.id === 'r1'),
    ).ex.map((e) => e.id),
  ).toEqual([UNK, SQUAT])
  expect(requiredTestValue(requiredTestValue(S).week)[1]).toEqual(['r1'])
  expect(requiredTestValue(S).favEx).toEqual([UNK, SQUAT])
  expect(requiredTestValue(requiredTestValue(S).exWeights)[UNK]?.w).toBeGreaterThan(0) // finishing a session moves it on, never away
  expect(requiredTestValue(requiredTestValue(S).exNotes)[UNK]).toBe('seat 4')
  expect(requiredTestValue(requiredTestValue(S).barWeights)[UNK]).toBe(15)
  for (const id of ['w1', 'w2'])
    expect(
      requiredTestValue(
        requiredTestValue(
          requiredTestValue(requiredTestValue(S).workouts).find((w: { id?: string | null }) => w.id === id),
        ).entries,
      ).map((e) => e.id),
    ).toEqual([UNK, SQUAT])
  expect(
    requiredTestValue(
      requiredTestValue(requiredTestValue(S).workouts).find((w: { id?: string | null }) => w.id === 'w1'),
    ).prs,
  ).toEqual([UNK])
  if (active) expect(requiredTestValue(requiredTestValue(S).active).entries.map((e) => e.id)).toEqual([UNK, SQUAT])
}

const mounted: TestRoot[] = []
// Home, the Library, History, the routine editor and the workout are Solid (C1, C2, D8, E3b): drawn as Solid views.
function renderView(view: import('./test-mount.ts').TestView) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}
const renderHome = () => renderView(() => createComponent(Home, {}))
function mountTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  return renderView(sheetNode(requiredTestValue(sheet)) as import('./test-mount.ts').TestView)
}

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSheets())
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null, timer: null, work: null })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('exercise ids this build does not know', () => {
  it('the id really is unknown here, and exOr stands in for it', () => {
    expect(EXIDX[UNK]).toBeUndefined()
    expect(exOr(UNK)).toMatchObject({ id: UNK, missing: true })
  })

  it('Home, the plan, the routine editor and the Library draw it', () => {
    seed()
    expect(renderHome().textContent).toContain('Push')
    renderView(() => createComponent(Plan, {}))
    const edit = renderView(() => createComponent(RoutineEdit, { pathname: '/plan/r/r1', params: { id: 'r1' } }))
    expect(edit.textContent).toContain('Unknown exercise')
    renderView(() => createComponent(Library, {}))
    renderView(() => createComponent(StructuralBalance, {}))
    expectKept(useStore.getState().S)
  })

  it('Home draws it on a rotation too', () => {
    seed('cards', {
      rotation: { id: 'rot1', sequence: ['r1'], label: 'Loop' },
      queue: { ids: ['r1'], since: Date.now() - DAY, startsOn: todayISO(), label: 'Loop', rotationId: 'rot1' },
      scheduleMode: 'rotation',
    })
    renderHome()
    renderView(() => createComponent(Plan, {}))
    expectKept(useStore.getState().S)
  })

  for (const view of ['cards', 'list', 'compact', 'focus']) {
    it(`the running workout draws it in the ${view} view`, () => {
      seed(view)
      const host = renderView(workoutView())
      expect(host.textContent).toContain('Unknown exercise')
      expectKept(useStore.getState().S)
    })
  }

  it('History, a past workout, its exercise history and detail draw it', () => {
    seed()
    renderView(() => createComponent(History, {}))
    workoutDetailSheet(useStore.getState().S.workouts[0])
    expect(mountTopSheet().textContent).toContain(UNK) // a past record names it by its id
    exerciseHistorySheet(UNK)
    mountTopSheet()
    exerciseDetailSheet(exOr(UNK))
    mountTopSheet()
    expectKept(useStore.getState().S)
  })

  it('Stats draws it, and its exercise picker leaves out the id it has no name for', () => {
    seed()
    const host = renderView(() => createComponent(Stats, {}))
    // Exercise progress opens on the known lift: an id with no name to show is left out of
    // the picker (stats/exercise-progress-model.ts), not charted as a bare number.
    expect(host.textContent).toContain('Barbell Full Squat · 100 kg')
    expectKept(useStore.getState().S)
  })

  it('starting the routine and finishing the session keep it, in the new workout too', () => {
    seed('cards', { active: null })
    interact(() => beginWorkout(['r1'], null))
    const A = useStore.getState().S.active
    expect(requiredTestValue(A).entries.map((e) => e.id)).toEqual([UNK, SQUAT])
    renderView(workoutView())
    interact(() =>
      useStore.getState().update((s) => {
        requiredTestValue(s.active).entries.forEach((e) =>
          requiredTestValue(e.sets).forEach((set) => {
            set.done = true
          }),
        )
      }),
    )
    interact(() => finishWorkout())
    const S = useStore.getState().S
    expect(S.active).toBeNull()
    expect(
      requiredTestValue(requiredTestValue(S.workouts.find((w) => w.id === requiredTestValue(A).id)).entries).map(
        (e) => e.id,
      ),
    ).toEqual([UNK, SQUAT])
    expectKept(S, { active: false })
  })

  it('a save, a sync merge and an adopted server copy carry it through untouched', () => {
    seed()
    interact(() =>
      useStore.getState().update((s) => {
        s.restSec = 120
      }),
    )
    const saved = JSON.parse(requiredTestValue(localStorage.getItem('gym_state_v1')))
    expectKept(saved)
    // The server's copy names the id; this device's older copy does not have it yet.
    const server = clone(saved)
    Reflect.deleteProperty(server, 'active')
    const local = clone(DEF)
    expectKept(mergeStates(server, local), { active: false })
    expectKept(mergeStates(local, server), { active: false })
    expectKept(restoredStateFor(local, server), { active: false })
  })
})
