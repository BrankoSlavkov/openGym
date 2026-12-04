import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// #907: a saved workout's detail marks each set against the same set last time, as the log stood
// before that workout; Settings can switch the arrows off.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { workoutDetailSheet } from './sheets.ts'
import { EXDB } from './lib/exercises-data.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const lift = requiredTestValue(EXDB.find((e) => e.bp !== 'cardio' && e.eq === 'barbell')).id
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
const mounted: TestRoot[] = []
function mountTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const done = (w: number, r: number, more = {}) => ({ w, r, done: true, ...more })
const workout = (id: string, d: string, sets: { w: number; r: number; done: boolean }[]) => ({
  id,
  d,
  start: new Date(d + 'T17:00:00').getTime(),
  end: new Date(d + 'T18:00:00').getTime(),
  name: 'Push',
  prs: [],
  routineIds: [],
  entries: [{ id: lift, target: { mode: 'reps' }, sets }],
})
const older = workout('w0', '2026-09-10', [done(77.5, 8), done(80, 7), done(60, 8), done(75, 6)])
const today = workout('w1', '2026-09-15', [
  done(40, 5, { phase: 'warmup' }),
  done(80, 8),
  done(80, 7),
  done(70, 6),
  done(75, 5),
])
const later = workout('w2', '2026-09-20', [done(100, 8), done(100, 8), done(100, 8), done(100, 8)])

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSheets())
beforeEach(() => {
  useUI.setState({ sheets: [], toast: vi.fn() })
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', routines: [], workouts: [older, today, later], active: null })
  useStore.setState({ S, user: null })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('set vs last time in a saved workout (#907)', () => {
  it('marks each work set against the workout before it, never a later one', () => {
    workoutDetailSheet(today)
    const host = mountTopSheet()
    const marks = [...host.querySelectorAll<HTMLElement>('.wd-ex .settrend')]
    expect(marks.map((m) => m.textContent)).toEqual(['↑', '=', '↑', '↓'])
    expect(marks.map((m) => m.getAttribute('aria-label'))).toEqual([
      '2.5 kg more than last time',
      'Same as last time',
      'Better estimated 1RM than last time',
      '1 rep fewer than last time',
    ])
  })
  it('the first workout of an exercise has nothing to compare', () => {
    workoutDetailSheet(older)
    expect(mountTopSheet().querySelectorAll<HTMLElement>('.settrend')).toHaveLength(0)
  })
  it('switched off in Settings, no arrows', () => {
    useStore.setState((s) => ({ S: { ...s.S, setTrend: false } }))
    workoutDetailSheet(today)
    expect(mountTopSheet().querySelectorAll<HTMLElement>('.settrend')).toHaveLength(0)
  })
})

describe('set notes in a saved workout', () => {
  it('marks the set and lists the note under the sets', () => {
    const noted = {
      ...today,
      entries: [
        {
          ...today.entries[0],
          sets: today.entries[0].sets.map((s, i: number) => (i === 2 ? { ...s, note: 'grip slipped' } : s)),
        },
      ],
    }
    workoutDetailSheet(noted)
    const host = mountTopSheet()
    expect(requiredTestValue(host.querySelector<HTMLElement>('.setnote-mark')).getAttribute('aria-label')).toBe(
      'Note: grip slipped',
    )
    expect(requiredTestValue(host.querySelector<HTMLElement>('.setnote-hist')).textContent).toBe('Set 2: grip slipped')
  })
})
