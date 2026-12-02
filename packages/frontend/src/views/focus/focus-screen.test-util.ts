// The Solid Focus view as the workout will draw it (migration-plan.md, D9 and E): the current
// exercise of the store's session, wired to the workout's own functions (views/workout/), so a tap
// logs, rests and moves on exactly as in the app. The React screen closes over each render's
// session; here the callbacks read it when they run.
import { createComponent, createMemo, createSignal, merge } from 'solid-js'
import { vi } from 'vite-plus/test'
import { supersetUnits, unitOf } from '../../lib/history.ts'
import type { ActiveEntry, ActiveSession, SetRow } from '../../lib/domain-types.ts'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import FocusView from '../FocusView.solid.tsx'
import type { FocusProgress, LiveEntry, Side } from '../workout-block-types.ts'
import { setToggles } from '../workout/set-toggle.ts'
import { workoutEdits } from '../workout/workout-edits.ts'
import { workoutNav } from '../workout/workout-nav.ts'
import type { FocusViewProps } from './focus-props.ts'

type Entry = Omit<Partial<LiveEntry>, 'id' | 'sets'> & { id: string; sets: SetRow[] }

export const session = () => {
  const active = useStore.getState().S.active
  if (!active) throw new Error('no session')
  return active
}
export const entryAt = (idx = 0) => {
  const entry = session().entries[idx]
  if (!entry) throw new Error(`no entry ${idx}`)
  return entry as LiveEntry
}
export const setAt = (i = 0, idx = 0) => {
  const set = entryAt(idx).sets[i]
  if (!set) throw new Error(`no set ${i}`)
  return set
}

/** Starts a session of `entries` in a fresh profile. */
export function startSession(entries: readonly Entry[], over: Partial<ProfileState> = {}) {
  const S: ProfileState = { ...structuredClone(DEF), unit: 'kg', restSec: 90, effort: 'none', ...over }
  const active: ActiveSession = {
    id: 'focus-test',
    d: '2026-11-29',
    start: Date.now(),
    routineId: null,
    name: 'Focus',
    bw: null,
    cur: 0,
    workoutView: 'focus',
    entries: structuredClone(entries) as ActiveEntry[],
  }
  useStore.setState({ S: { ...S, active }, user: null })
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null, countIn: null })
}

export interface DrawnFocus {
  host: HTMLDivElement
  root: TestRoot
  startRest: ReturnType<typeof vi.fn>
  edits: () => ReturnType<typeof workoutEdits>
  /** Ends the hold last started, after `sec` seconds, like the work timer. */
  endHold: (sec: number) => void
}

/** Draws Focus on the session; `over` replaces props (a callback to count its calls, say). */
export function drawFocus(over: Partial<FocusViewProps> = {}): DrawnFocus {
  const [epoch, setEpoch] = createSignal(0)
  let epochNow = 0
  // The epoch is a signal under the ref the workout's functions bump.
  const focusPointerEpoch = {
    get current() {
      return epochNow
    },
    set current(v: number) {
      epochNow = v
      setEpoch(v)
    },
  }
  // Where each exercise stands as the screen opens (useProgressHighWater).
  const progressHighWater = { current: session().entries.map((e) => (e.sets ?? []).filter((x) => x.done).length) }
  const update = useStore.getState().update
  const startRest = vi.fn(useUI.getState().startRest)
  let endHold: (sec: number) => void = () => {}
  const edits = () =>
    workoutEdits({
      A: session(),
      S: useStore.getState().S,
      update,
      editing: false,
      focusMode: true,
      focusPointerEpoch,
      progressHighWater,
      lastCur: { current: null },
    })
  const toggles = () =>
    setToggles({
      A: session(),
      S: useStore.getState().S,
      update,
      editing: false,
      units: supersetUnits(session().entries),
      startRest,
      stopRest: useUI.getState().stopRest,
      progressHighWater,
      collapseOn: false,
      revealCur: { current: false },
      modeAt: edits().modeAt,
    })
  const nav = workoutNav({ update, skipDone: false, workoutView: 'focus', listMode: false, collapseOn: false })

  // ActiveWorkout's blockProps: the callbacks of the exercise at `idx`.
  const block = (idx: number) => {
    const toggle = (i: number, side: Side | undefined, onFocusProgress?: FocusProgress) =>
      toggles().checkedToggle(idx, i, side, { onFocusProgress })
    return {
      onToggle: (i, done) => toggle(i, undefined, done),
      onToggleSide: (i, side, done) => toggle(i, side, done),
      onField: (i, field, value) => edits().setField(idx, i, field, value),
      onMutateSet: (i, fn) =>
        edits().mutEntry(idx, (entry) => {
          const row = entry.sets[i]
          if (row) entry.sets[i] = fn(row)
        }),
      onStartTimed: (i, done) => {
        endHold = (sec) => {
          edits().mutEntry(idx, (entry) => {
            const row = entry.sets[i]
            if (row) row.sec = sec
          })
          toggles().toggle(idx, i, undefined, { onFocusProgress: done })
        }
      },
      onAddSet: () => edits().addSet(idx),
      onAddWarmup: () => edits().addWarmup(idx),
      onRemoveSetAt: (i) => edits().removeSetAt(idx, i),
      onProgressionSettings: null,
      onSwap: () => {
        focusPointerEpoch.current++
      },
      onRemoveExercise: () => {},
      onNoProg: (on) =>
        edits().mutEntry(idx, (entry) => {
          if (on) entry.noProg = true
          else delete entry.noProg
        }),
      onUnpair: () => edits().unpairAt(idx),
      onSelectEntry: nav.selectFocusEntry,
      onAdvanceUnit: nav.advanceFocusUnit,
    } satisfies Partial<FocusViewProps>
  }

  const Screen = () => {
    const A = useStore.select((s) => s.S.active)
    const busy = useUI.select((s) => !!s.work)
    const cur = createMemo(() => A()?.cur ?? 0)
    const unit = createMemo(() => unitOf(supersetUnits(A()?.entries ?? []), cur()))
    const callbacks = createMemo(() => block(cur()))
    const alone = () => unit().length <= 1
    const state = {
      get entryIdx() {
        return cur()
      },
      get unit() {
        return unit()
      },
      get pointerEpoch() {
        return epoch()
      },
      get busy() {
        return busy()
      },
      get onPairPrev() {
        const at = cur()
        return alone() && at > 0 ? () => edits().pairAt(at - 1, at) : null
      },
      get onPairNext() {
        const at = cur()
        return alone() && at < (A()?.entries.length ?? 0) - 1 ? () => edits().pairAt(at, at + 1) : null
      },
    }
    return createComponent(FocusView, merge(callbacks, state, over) as FocusViewProps)
  }

  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  interact(() => root.render(() => createComponent(Screen, {})))
  return { host, root, startRest, edits, endHold: (sec) => interact(() => endHold(sec)) }
}
