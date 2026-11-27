// The tour's copies of the data (migration-plan.md, A6; moved unchanged from components/Tour.tsx):
// the practice workout runs on a sample session, the plan tutorial builds its routine in a copy
// until Save, and the data tutorial edits a copy with a pretend workout in it (useStore
// enterTourSandbox). None of those copies is saved or synced, and each is gone the moment the tour
// leaves the stops that use it, finished, skipped or closed.
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { todayISO } from '../../lib/format.ts'
import { scheduleModeOf } from '../../lib/rotation.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { SAMPLE_ROUTINE_ID, SAMPLE_WORKOUT_ID, type Step } from '../../lib/tour.ts'
import { beginWorkout } from '../start/start-flow.ts'

// Which optional stops this profile gets (lib/tour.js tourSteps).
export const profileOf = (S: ProfileState) => ({
  plannedDays:
    scheduleModeOf(S) !== 'rotation' &&
    Object.values(S.week || {}).some((v) =>
      (Array.isArray(v) ? v : v ? [v] : []).some((id) => S.routines.some((r) => r.id === id)),
    ),
  rest: (S.restSec ?? 90) > 0,
  swipe: !!workoutControls(S).swipeSets && (S.workoutView || 'cards') !== 'focus',
  balance: S.workouts.length > 0 || S.routines.some((r) => r.ex?.length),
  workouts: S.workouts.length > 0,
})

// The sample session: a routine of two classics, only ever inside the sandbox.
const sampleRoutine = (S: ProfileState): Routine => ({
  id: SAMPLE_ROUTINE_ID,
  name: 'Practice run',
  emoji: 'barbell',
  ex: [
    { id: '0025', sets: 3, reps: 8, weight: S.unit === 'lb' ? 45 : 20 },
    { id: '0043', sets: 3, reps: 8, weight: S.unit === 'lb' ? 95 : 40 },
  ],
})
// The data tutorial's pretend workout (today, so it heads History) and a weigh-in to go with it.
function addSamples(s: ProfileState) {
  const lb = s.unit === 'lb',
    now = Date.now(),
    d = todayISO()
  const w = (kg: number, l: number) => (lb ? l : kg)
  s.workouts = [
    ...(s.workouts || []),
    {
      id: SAMPLE_WORKOUT_ID,
      name: 'Practice session',
      d,
      start: now - 70 * 60000,
      end: now - 15 * 60000,
      note: 'Felt strong. Probably the coffee.',
      entries: [
        {
          id: '0025',
          sets: [
            { w: w(20, 45), r: 8, done: true },
            { w: w(22.5, 50), r: 8, done: true },
            { w: w(25, 55), r: 6, done: true },
          ],
        },
        {
          id: '0043',
          sets: [
            { w: w(40, 95), r: 8, done: true },
            { w: w(40, 95), r: 8, done: true },
          ],
        },
      ],
    },
  ]
  if (!(s.bodyweight || []).some((b) => b.d === d)) {
    const last = (s.bodyweight || []).at(-1)
    s.bodyweight = [...(s.bodyweight || []), { d, w: last?.w || w(75, 165), t: now }]
  }
}

export function startPractice() {
  const st = useStore.getState()
  if (st.tourSandbox) return
  st.enterTourSandbox((s) => {
    s.routines = [...s.routines, sampleRoutine(s)]
    s.active = null
  })
  beginWorkout([SAMPLE_ROUTINE_ID], null)
  const S = useStore.getState().S
  if (S.active)
    useStore.getState().update((s) => {
      if (s.active) s.active.tour = true
    })
}
export function endPractice() {
  if (!useStore.getState().tourSandbox) return
  const ui = useUI.getState()
  ui.stopRest()
  ui.stopWork?.()
  useStore.getState().leaveTourSandbox()
}

// Which sandbox is up: one at a time, the one the stop asks for.
let sandboxKind: Step['sandbox'] | null = null
export function sandboxFor(kind: Step['sandbox']) {
  if (kind && sandboxKind === kind && useStore.getState().tourSandbox) return
  leaveSandbox()
  if (!kind) return
  if (kind === 'practice') startPractice()
  else
    useStore.getState().enterTourSandbox((s) => {
      s.active = null
      if (kind === 'edit') addSamples(s)
    })
  sandboxKind = kind
}
export function leaveSandbox() {
  endPractice()
  sandboxKind = null
}

/** The plan tutorial's Save: the routine built in the copy goes into the real plan, with any
    exercise made for it on the way. True when there was one to save. */
export function commitPlan(id: string | null | undefined) {
  const st = useStore.getState()
  const r = st.tourSandbox && st.S.routines.find((x) => x.id === id)
  if (!r) return false
  const routine: Routine = JSON.parse(JSON.stringify(r))
  const custom = (st.S.customEx || []).filter((c) => routine.ex.some((e) => e.id === c.id))
  leaveSandbox()
  useStore.getState().update((s) => {
    const at = s.routines.findIndex((x) => x.id === routine.id)
    if (at >= 0) s.routines[at] = routine
    else s.routines.push(routine)
    s.customEx = s.customEx || []
    for (const c of custom)
      if (!s.customEx.some((x) => x.id === c.id)) s.customEx.push(JSON.parse(JSON.stringify(c)) as typeof c)
  })
  return true
}
