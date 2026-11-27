// The workout lifecycle: Start (the check-in, the weigh-in, the session built), Repeat and a built
// session. A plain module (migration-plan.md, B8; was components/sheets/StartFlow.tsx): the check-in
// and the weigh-in are Solid sheets from the lazy chunk, so the tab bar's Start stays light.
import { useUI } from '../../store/useUI.ts'
import { todayISO, uid } from '../../lib/format.ts'
import { modeOf, isPerSide } from '../../lib/history.ts'
import { closeThenNav, navToWorkout } from '../../lib/nav.ts'
import { refusalsFor } from '../../lib/session-targets.ts'
import { repeatSessionEntries } from '../../lib/session-repeat.ts'
import { buildSessionEntry } from '../../lib/session-start.ts'
import { buildCombinedEntries, deriveSessionName } from '../../lib/session-merge.ts'
import { leadEntries, type Leftovers } from '../../lib/leftovers.ts'
import { isOn } from '../../lib/modules.ts'
import { checkinMode, withForm, readForm, goLighter, canGoLighter, LIGHTER_KINDS } from '../../lib/daily-form.ts'
import type { DailyFormLighter, RoutineSlot, Workout } from '../../lib/domain-types.ts'
import { bwSheet, dailyCheckinSheet } from '../sheets/solid-sheets-lazy.ts'
import { S, toast, update, updateGet } from '../sheets/shared/store.ts'

/* ============================ workout lifecycle ============================ */
// `routineIds` accepts `string | string[] | null` — `[r.id]` for one routine,
// `effectiveRoutineIds(...)` for today's planned session, `[]` / null for explicit freestyle.
// `opts.lead`: exercises a last session did not get to (lib/leftovers.ts, #985), done first.
/** Which routines a session starts from: one, several, or none (freestyle). */
type RoutineIds = readonly string[] | string | null | undefined
export interface StartOptions {
  /** The daily check-in was answered (or skipped) already. */
  checked?: boolean
  /** Exercises a last session did not get to, done first. */
  lead?: Leftovers | null
  lighter?: DailyFormLighter | null
}
export function startFlow(routineIds: RoutineIds, opts: StartOptions = {}) {
  // The daily-form check-in comes first (v1.4.5, lib/daily-form.ts): only when switched on
  // (Settings → Workout), never with the Health module off, once a day.
  if (!opts.checked && checkinMode(S(), todayISO())) {
    askDailyCheckin(routineIds, opts)
    return
  }
  // The weigh-in is a setting (Settings → During a workout, issue #137): off goes straight
  // into the session with no body weight on it, same as "Start without weighing in".
  // Off in Settings → Workout, or with the Body module (Settings → Modules): straight into the session.
  if (S().weighIn === false || !isOn(S(), 'body')) {
    beginWorkout(routineIds, null, opts)
    return
  }
  bwSheet({ required: true, onDone: (bw) => beginWorkout(routineIds, bw, opts) })
}
function askDailyCheckin(routineIds: RoutineIds, opts: StartOptions) {
  const st = S()
  const today = todayISO()
  // Which ways of going lighter this session can take, worked out on the entries it will start with.
  const preview = { entries: buildCombinedEntries(st, routineIds).entries }
  const lighter = LIGHTER_KINDS.filter((k) => canGoLighter(preview, k))
  const go = (more: StartOptions) => startFlow(routineIds, { ...opts, checked: true, ...more })
  dailyCheckinSheet({
    lighter,
    onDone: ({ form, lighter: kind }) => {
      if (readForm(form))
        update((s) => {
          s.dayForm = withForm(s.dayForm, today, { ...form, lighter: kind })
        })
      go(kind ? { lighter: kind } : {})
    },
    onSkip: () => go({}),
  })
}
export function beginWorkout(
  routineIds: RoutineIds,
  bw: number | null,
  { lead = null, lighter = null }: StartOptions = {},
) {
  const st = S()
  const built = buildCombinedEntries(st, routineIds)
  const { routineIds: rids, routines } = built
  // The leftovers keep their own routine's `rid`, so the history reads them back per routine;
  // the session stays today's (routineIds), so the plan and the queue count today only.
  const first = leadEntries(st, lead)
  const entries = first.length ? [...first, ...built.entries] : built.entries
  const startAt = Date.now()
  update((s) => {
    s.active = {
      id: uid(),
      d: todayISO(),
      start: startAt,
      // A session tracks its routines as a list; per-entry `rid` carries which one each
      // exercise came from. No top-level `excludeFromProgression` — per-entry `noProg` does it.
      routineIds: rids,
      name:
        (routines.length
          ? deriveSessionName(routines.map((r) => r.name))
          : first.length
            ? deriveSessionName((lead?.routines || []).map((r) => r.name))
            : 'Freestyle') ?? undefined,
      bw: bw || null,
      cur: 0,
      entries,
      // Snapshot the layout at start so the header ⋮ can change it for this session only —
      // changing the saved default (Settings → Workout view) mid-session leaves it alone.
      workoutView: st.workoutView || 'cards',
    }
  })
  // "Go lighter" from the check-in (lib/daily-form.ts): today's numbers only, said so.
  if (lighter) {
    const n = updateGet((s) => goLighter(s, lighter))
    if (n)
      toast(
        lighter === 'load'
          ? 'Lighter day: 10% off the weights. Progression sits this one out.'
          : 'Lighter day: one set fewer per exercise. Progression sits this one out.',
      )
  }
  useUI.getState().stopRest()
  navToWorkout()
  // Today's rows from a coach or planner that did not fit this routine (#972): said, not applied.
  const refused = refusalsFor(st, routines, todayISO(), { modeOf, isPerSide })[0]
  if (refused)
    toast(`Today’s planned rows for ${refused.routine} didn’t fit, so the routine’s own are up: ${refused.errors[0]}`)
}

// "Repeat today" (#58): a saved workout's exercises as a new freestyle session dated today, each
// seeded from what that workout logged (lib/session-repeat.ts). The weigh-in asks first, the
// way starting any workout does.
export function repeatWorkout(w: Workout, close?: () => void) {
  const st = S()
  if (st.active) {
    toast('Finish the current workout first.')
    return
  }
  const { entries, skipped } = repeatSessionEntries(st, w)
  if (!entries.length) {
    toast('Nothing to repeat. Its exercises no longer exist.')
    return
  }
  const go = (bw: number | null) => {
    if (S().active) {
      toast('Finish the current workout first.')
      return
    }
    update((s) => {
      s.active = {
        id: uid(),
        d: todayISO(),
        start: Date.now(),
        routineIds: [],
        name: w.name || 'Freestyle',
        bw: bw || null,
        cur: 0,
        entries,
        workoutView: s.workoutView || 'cards',
      }
    })
    useUI.getState().stopRest()
    if (close) closeThenNav(close, '/workout')
    else navToWorkout()
    if (skipped)
      toast(
        skipped === 1
          ? `${skipped} exercise no longer exists and was left out.`
          : `${skipped} exercises no longer exist and were left out.`,
      )
  }
  if (st.weighIn === false) {
    go(null)
    return
  }
  if (close) close()
  bwSheet({ required: true, onDone: go })
}

// A built session (components/SessionBuilder.solid.tsx, lib/session-builder.ts) as a freestyle workout
// dated today: each exercise built the way one added to a running session is (buildSessionEntry),
// so it opens at last time's numbers, or the pick's own sets and reps for an exercise new to you.
export function startBuiltSession(cfgs: readonly RoutineSlot[], name: string, close?: () => void) {
  const st = S()
  if (st.active) {
    toast('Finish the current workout first.')
    return
  }
  const go = (bw: number | null) => {
    if (S().active) {
      toast('Finish the current workout first.')
      return
    }
    const now = S()
    const entries = cfgs.map((c) => ({ id: c.id, ...buildSessionEntry(now, c.id, c, null) }))
    update((s) => {
      s.active = {
        id: uid(),
        d: todayISO(),
        start: Date.now(),
        routineIds: [],
        name: name || 'Freestyle',
        bw: bw || null,
        cur: 0,
        entries,
        workoutView: s.workoutView || 'cards',
      }
    })
    useUI.getState().stopRest()
    if (close) closeThenNav(close, '/workout')
    else navToWorkout()
  }
  if (st.weighIn === false || !isOn(st, 'body')) {
    go(null)
    return
  }
  if (close) close()
  bwSheet({ required: true, onDone: go })
}
