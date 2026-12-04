import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// Freestyle progression (#910): an exercise added to a freestyle workout opens at what you did
// last time (#50), so its settings sheet must not promise "Follow the routine (Linear
// progression)" or offer rules that are never applied, and a mid-session edit of it must not
// apply a linear step nobody picked.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSheets } from './sheets-lazy.ts'
import { EXDB } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.ts'
import { buildSessionEntry, buildPlannedEntry, type PlannedEntry } from '../../lib/session-start.ts'
import { buildCompletedWorkout } from '../../lib/finish-workout.ts'
import { freestyleConfig, pickedExerciseConfig } from '../../lib/history.ts'
import { isWarmupRow, type RowLike } from '../../lib/workout-model.ts'
import type { ActiveEntry, WorkoutEntry, ExerciseId, SetRow } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSheets())

const BENCH = '0025'
const ex = EXDB.find((e) => e.id === BENCH)
const mounted: [TestRoot, HTMLDivElement][] = []
function render(sheet: SheetEntry | undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const open = (
  cfg: import('../../lib/domain-types.ts').EntryTarget,
  opts: { backups?: boolean; freestyle?: (false | 'add' | 'edit') | null } | undefined,
) => {
  exConfigSheet(
    requiredTestValue(ex),
    { sets: 2, reps: 8, weight: 60, mode: 'reps', ...cfg },
    vi.fn(),
    null,
    null,
    null,
    null,
    'Add to this workout',
    opts,
  )
  return render(useUI.getState().sheets.at(-1))
}

describe('the exercise sheet in a freestyle workout', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [] })
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach(([root, host]) => {
        root.unmount()
        host.remove()
      })
    })
  })

  it('adding one: says freestyle repeats last time, and offers no rule it would not apply', () => {
    const host = open({ prog: 'double', repsMin: 6 }, { freestyle: 'add' })
    expect(host.textContent).not.toMatch(/Follow the routine/)
    expect(host.textContent).toMatch(/Freestyle repeats what you did last time/)
    expect(host.textContent).not.toMatch(/Double progression/)
    expect(host.textContent).not.toMatch(/Reps from/)
  })

  it('its settings mid-workout: no rule unless one is picked, never "Follow the routine (Linear progression)"', () => {
    const host = open({}, { freestyle: 'edit' })
    expect(host.textContent).not.toMatch(/Follow the routine/)
    expect(host.textContent).toMatch(/No rule \(freestyle\)/)
    expect(host.textContent).toMatch(/Freestyle keeps the numbers you set/)
    const picked = open({ prog: 'double', repsMin: 6 }, { freestyle: 'edit' })
    expect(picked.textContent).toMatch(/Double progression/)
    expect(picked.textContent).toMatch(/Reps from/)
  })

  it('keeps the rule picker everywhere else', () => {
    const host = open({}, {})
    expect(host.textContent).toMatch(/Follow the routine \(Linear progression\)/)
  })
})

describe('a freestyle exercise edited mid-session', () => {
  const work = (e: PlannedEntry) => e.sets.filter((s: RowLike | null | undefined) => !isWarmupRow(s))
  const state = (): import('../../lib/domain-types.ts').AppState => ({
    unit: 'kg',
    exWeights: {},
    routines: [],
    workouts: [],
    week: {},
    dayPlan: {},
  })
  const add = (
    st: import('../../lib/domain-types.ts').AppState,
    edit: Partial<{ sets: number; reps: number; weight: number }> = {},
  ) => {
    const seed = freestyleConfig(st, { id: BENCH, ...pickedExerciseConfig(BENCH) })
    return { id: BENCH, ...buildSessionEntry(st, BENCH, { ...seed, ...edit }, null, null) }
  }
  const train = (
    st: import('../../lib/domain-types.ts').AppState,
    entry: ActiveEntry & WorkoutEntry & { id: ExerciseId; sets: SetRow[] },
    r: number,
    w: number,
  ) => {
    const sets = entry.sets.map((s: RowLike | null | undefined) =>
      isWarmupRow(s) ? { ...s, done: true } : { ...s, r, w, done: true },
    )
    requiredTestValue(st.workouts).push(
      buildCompletedWorkout(
        { id: 'f', d: '2026-09-01', start: 1000, routineIds: [], name: 'Freestyle', entries: [{ ...entry, sets }] },
        { end: 1001 },
      ),
    )
  }

  it('is rebuilt at the numbers saved, not a linear step up (the call Workout.tsx makes without a routine)', () => {
    const st = state()
    train(st, add(st, { sets: 2, reps: 8, weight: 60 }), 8, 60)
    const today = add(st)
    expect(work(today).map((s) => s.w)).toEqual([60, 60])
    const rebuilt = buildPlannedEntry(st, { ...today.target, id: BENCH }, undefined, { noProg: true })
    expect(requiredTestValue(rebuilt.plan).policy).toBe('off')
    expect(work(rebuilt).map((s) => [s.w, s.r])).toEqual([
      [60, 8],
      [60, 8],
    ])
  })
})
