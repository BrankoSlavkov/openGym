import { componentStyles } from './Plan.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Plan.styles.ts'
import { useRef, useState } from 'react'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { DAYN, DAYS, weekOrder, weekStartOf, uid, exCount, routineCount, todayISO, fmtDate } from '../lib/format.ts'
import { nameIn, said } from '../lib/a11y-name.ts'
import {
  dayAssignSheet,
  starterPlanSheet,
  confirmSheet,
  menuSheet,
  planHasRoutines,
  exportPlanFile,
  printWholePlan,
  importPlanFile,
} from '../sheets.tsx'
import Icon from '../components/Icon.tsx'
import EmptyState from '../components/EmptyState.tsx'
import { Button, Row, Section, Segmented } from '../components/ui.tsx'
import SwipeRow from '../components/SwipeRow.tsx'
import { copyRoutine, deleteRoutine, restoreRoutine, routineSnapshot } from '../lib/routines.ts'
import MiniBodyMap from '../components/MiniBodyMap.tsx'
import { workoutControls } from '../lib/workout-controls.ts'
import { tappable } from '../lib/use-sheet-keyboard.ts'
import { useListReorder, moved } from '../lib/use-list-reorder.ts'
import { glyphOf, DEFAULT_GLYPH } from '../lib/glyphs.ts'
import { DEMO } from '../lib/demo.ts'

import { coachAvailable } from '../lib/coach.ts'
import { queueOf, queueView } from '../lib/queue.ts'
import { deriveSessionName } from '../lib/session-merge.ts'
import { programmeChip } from '../lib/programmes.ts'
import { markUndone, undoMarks } from '../lib/sync-merge.ts'
import {
  scheduleModeOf,
  queueRecovery,
  rotationIds,
  saveRotation,
  startNewPass,
  startPass,
  stopPass,
  chooseRotation,
  chooseFixedWeek,
  sequenceOf,
  isSimpleSequence,
  segmentAt,
  REST,
} from '../lib/rotation.ts'
import { isOn } from '../lib/modules.ts'
import { groupRoutines, folderOpen, setFolderOpen, folderOf } from '../lib/routine-folders.ts'
import { isFavRoutine } from '../lib/routine-favs.ts'
import { routineFromWorkoutSheet } from '../components/RoutineFromWorkout.tsx'
import { routineSources } from '../lib/session-routines.ts'
import type { ChangeEvent } from 'react'
import type { AppState, DayPlan, Queue, Rotation, Routine, ScheduleMode } from '../lib/domain-types.ts'
import type { QueueItem } from '../lib/queue.ts'
import type { UndoChangeMarks } from '../lib/sync-merge.ts'
import type { NavigateFn } from '../router/hooks.tsx'
import type { ProfileState } from '../store/useStore.ts'

type PlanView = 'schedule' | 'routines'
// A weekday's routines in S.week: one id, several, or none.
const dayIds = (v: string | string[] | undefined): string[] => (v == null ? [] : Array.isArray(v) ? v : [v])
type Update = (mut: (s: ProfileState) => void) => void
/** What deleteRoutineWithUndo keeps for its Undo: the routine's snapshot and what the removal moved. */
type DeletedRoutine = NonNullable<ReturnType<typeof routineSnapshot>> & { marks?: UndoChangeMarks }
/** What takeOutOfLoop keeps for its Undo (undoTakeOut). */
export interface TakenOut {
  id: string
  at: number
  label: string
  snap: { rotation: Rotation | null; queue: Queue | null; dayPlan: DayPlan }
  mark: string
  marks: UndoChangeMarks
}

// Plan has two views (v1.3.11): Schedule (how you train, and when) and Routines (what you
// train). The last one you looked at comes back: a per-device convenience, never synced, so it
// lives in this browser's storage and not in S.
export const PLAN_VIEW_KEY = 'gym_plan_view'
const readView = (): PlanView => {
  try {
    return localStorage.getItem(PLAN_VIEW_KEY) === 'routines' ? 'routines' : 'schedule'
  } catch {
    return 'schedule'
  }
}

/* Undo for Plan's two removals (v1.3.11). Both go through the store's normal update, so sync
   sees an ordinary edit (a routine put back clears its own removal stamp, lib/sync-merge.js). */

/** Deletes a routine with an Undo toast in place of a confirm: the toast puts it back exactly,
 *  list place, weekdays, reschedules and loop included (lib/routines.js routineSnapshot). */
export function deleteRoutineWithUndo(id: string) {
  const st = useStore.getState()
  const found = routineSnapshot(st.S, id)
  if (!found) return false
  const snap: DeletedRoutine = found
  const before = st.S
  st.update((s) => {
    deleteRoutine(s, id)
  })
  // What the removal moved (weekdays, reschedules, the loop), for the Undo to mark as put back:
  // a change another device made to one of them before it saw the removal then still wins.
  snap.marks = undoMarks(before, useStore.getState().S)
  useUI.getState().toast(`“${snap.routine.name}” gone.`, { action: 'Undo', onAction: () => undoDeleteRoutine(snap) })
  return true
}
export function undoDeleteRoutine(snap: DeletedRoutine) {
  let ok = false
  useStore.getState().update((s) => {
    ok = restoreRoutine(s, snap)
    if (ok && snap.marks) markUndone(s, snap.marks)
  })
  // False when a sync brought it back first (another device's Undo, or its later edit).
  if (!ok) useUI.getState().toast('It’s already back.')
  return ok
}

/** Takes a routine out of the loop (the swipe and the edit-mode minus), with an Undo. The removal
 *  is the editor's own (`setSeq`), which may sweep the routine's future pins or roll a finished
 *  round over; so while the loop is still what the removal left, Undo puts the loop, the round and
 *  the swept pins back as they were. Once something else changed the loop, it just slots the
 *  routine back in at its old place, through the same save an edit uses. */
export function takeOutOfLoop(
  idOrAt: string | number,
  setSeq: (ids: string[]) => void,
  seq: readonly string[],
  label: string,
) {
  // By position: a loop may hold a routine twice, or several rest days (#536). An id means its
  // first place, as before.
  const at = typeof idOrAt === 'number' ? idOrAt : seq.indexOf(idOrAt)
  if (at < 0 || at >= seq.length) return false
  const id = seq[at]
  if (id == null) return false
  const before = useStore.getState().S
  const snap = structuredClone({
    rotation: before.rotation ?? null,
    queue: before.queue ?? null,
    dayPlan: before.dayPlan ?? {},
  })
  setSeq(seq.filter((x, i) => i !== at))
  const after = useStore.getState().S
  const mark = loopMark(after)
  const marks = undoMarks(before, after)
  const name = id === REST ? 'Rest day' : (before.routines.find((r) => r.id === id)?.name ?? id)
  useUI.getState().toast(`“${name}” is out of the loop.`, {
    action: 'Undo',
    onAction: () => undoTakeOut({ id, at, label, snap, mark, marks }),
  })
  return true
}
// What the loop looked like right after a removal: the saved loop, the pass and the mode switch.
const loopMark = (S: AppState) => JSON.stringify([S.rotation ?? null, S.queue ?? null, S.scheduleMode ?? null])
export function undoTakeOut({ id, at, label, snap, mark, marks }: TakenOut) {
  if (id !== REST && !useStore.getState().S.routines.some((r) => r.id === id)) {
    useUI.getState().toast('Too late, that one’s gone')
    return false
  }
  useStore.getState().update((s) => {
    if (loopMark(s) === mark) {
      s.rotation = snap.rotation
      s.queue = snap.queue
      const pins = Object.entries(snap.dayPlan).filter(([iso]) => s.dayPlan?.[iso] == null)
      if (pins.length) s.dayPlan = { ...(s.dayPlan || {}), ...Object.fromEntries(pins) }
      // Put back exactly: a reorder another device made before it saw the removal still wins.
      if (marks) markUndone(s, marks)
      return
    }
    // Only a loop that is still this app's and still running gets a pass written. After "Fixed
    // week", or with a coach's or planner's queue in charge, a new pass would quietly take over
    // again, so the routine just goes back into the saved loop for the next time it starts.
    const q = queueOf(s)
    const ours =
      scheduleModeOf(s) === 'rotation' && (!s.queue || (!!q && !!s.rotation && q.rotationId === s.rotation.id))
    if (!ours) {
      const seq = Array.isArray(s.rotation?.sequence) ? s.rotation.sequence : null
      if (seq && (id === REST || !isSimpleSequence(seq) || !seq.includes(id))) {
        const next = seq.slice()
        next.splice(Math.min(at, next.length), 0, id)
        if (s.rotation) s.rotation = { ...s.rotation, sequence: next }
      }
      return
    }
    const full = sequenceOf(s)
    const looped = full.length && !isSimpleSequence(full)
    const ids = looped ? full : (q?.ids ?? rotationIds(s))
    if (!looped && id !== REST && ids.includes(id)) return
    const next = ids.slice()
    next.splice(Math.min(at, next.length), 0, id)
    saveRotation(s, next, s.queue?.label || s.rotation?.label || label)
  })
  return true
}

// The flash a row lands with when a swipe brought it (a duplicate, an undo): one per new value.
let flashSeq = 0

export default function Plan() {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const config = useStore((s) => s.config)
  const user = useStore((s) => s.user)
  const fileRef = useRef<HTMLInputElement>(null)
  const [view, setViewState] = useState<PlanView>(readView)
  const setView = (v: PlanView) => {
    setViewState(v)
    try {
      localStorage.setItem(PLAN_VIEW_KEY, v)
    } catch {
      /* private mode: the view just isn't remembered */
    }
  }

  /* The Coach's way in from Plan: its own button in the header (a banner over the week was too
     loud, the last entry of the share menu too hidden). Gated by the same predicate every other
     Coach surface uses, so an instance without the feature sees exactly the header it would have
     without it. */
  const showCoach = isOn(S, 'coach') && coachAvailable(config, user, { demo: DEMO })

  // Share, print, import and starter plans: one menu behind the header button, so the
  // two views below are only about the plan itself.
  const openMenu = () => {
    const has = planHasRoutines(S)
    menuSheet({
      title: 'Plan',
      subtitle: has ? null : 'Add an exercise to a routine first. An empty plan has nothing to share.',
      items: [
        {
          icon: 'share',
          label: 'Export plan file',
          sub: 'A small file a friend can import into their own openGym. Routines only, none of your workouts or weigh-ins.',
          disabled: !has,
          onClick: exportPlanFile,
        },
        { icon: 'note', label: 'Print / Save as PDF', disabled: !has, onClick: printWholePlan },
        { icon: 'download', label: 'Import a plan file', onClick: () => fileRef.current?.click() },
        { icon: 'clipboard', label: 'Load starter plan', onClick: starterPlanSheet },
        {
          icon: 'history',
          label: 'Routine from a past workout',
          disabled: !routineSources(S.workouts, 1).length,
          onClick: () => routineFromWorkoutSheet((id: string) => nav('/plan/r/' + id)),
        },
        {
          icon: 'calendar',
          label: 'Programmes',
          sub: 'Your routines as a block of weeks, with starter programmes to try.',
          onClick: () => nav('/plan/programmes'),
        },
      ],
    })
  }
  const pickFile = (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0]
    ev.target.value = ''
    importPlanFile(f)
  }

  const mode = scheduleModeOf(S)
  // A running programme wrote the schedule below (lib/programmes.js); the strip says whose it is.
  const progChip = programmeChip(S)

  return (
    <div className="narrow plan">
      <div className="hdr">
        <div>
          <h1>Plan</h1>
          <div className="sub">{mode === 'rotation' ? 'Your routines in a loop' : 'Your weekly routine'}</div>
        </div>
        <div className="hdr-actions">
          {showCoach && (
            <Button size="sm" variant="tinted" icon="sparkles" onClick={() => nav('/coach')}>
              Coach
            </Button>
          )}
          <button
            className="iconbtn"
            data-tour="plan-menu"
            onClick={openMenu}
            aria-label="Plan options"
            title="Plan options"
          >
            <Icon name="share" />
          </button>
        </div>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" onChange={pickFile} hidden />
      <Segmented
        className="plan-views"
        tour="plan-views"
        value={view}
        onChange={setView}
        options={[
          { value: 'schedule', label: 'Schedule' },
          { value: 'routines', label: 'Routines' },
        ]}
      />
      {progChip && (
        <button
          type="button"
          className={'prog-strip ' + stylex.props(componentStyles.progStrip).className}
          onClick={() => nav('/plan/programmes')}
        >
          <Icon name="calendar" />
          <span className="grow">{(S.programme && S.programmes?.[S.programme.id]?.name) || 'Programme'}</span>
          <span className="tag acc">{progChip}</span>
        </button>
      )}
      {view === 'routines' ? (
        <Routines S={S} update={update} nav={nav} />
      ) : (
        <Schedule S={S} update={update} nav={nav} mode={mode} />
      )}
    </div>
  )
}

/* ================================ Schedule ================================ */

// An empty routine, opened in its editor. From the Routines tab's header, and from the Schedule's
// empty state: "Build my own plan" on Home lands there, and it said "Make one" without a way to.
function newRoutine(update: Update, nav: NavigateFn) {
  const r: Routine = { id: uid(), name: 'New routine', emoji: DEFAULT_GLYPH, ex: [] }
  update((s) => {
    s.routines.push(r)
  })
  nav('/plan/r/' + r.id)
}

interface ScheduleProps {
  S: ProfileState
  update: Update
  nav: NavigateFn
  mode: ScheduleMode
}

function Schedule({ S, update, nav, mode }: ScheduleProps) {
  const [editLoop, setEditLoop] = useState(false)
  /* The rotation editor. What it shows is the live pass when there is one, otherwise the saved
     sequence — S.rotation is only a definition, so the pass is the truth whenever it exists.
     Every edit writes straight through saveRotation: an edit IS the save (and, for a queue
     somebody else wrote, the adoption), so there is no half-edited state to lose. `since` and
     `startsOn` carry over, so progress already logged survives a reorder. */
  const liveQ = queueOf(S)
  // A loop with rest days or a routine twice (#536) is edited as the whole saved sequence; its
  // pass is only the running segment of it. A simple loop shows its pass, as it always has.
  const fullSeq = sequenceOf(S)
  const ownLoop = !liveQ || (!!S.rotation && liveQ.rotationId === S.rotation.id)
  const looped = ownLoop && fullSeq.length > 0 && !isSimpleSequence(fullSeq)
  const seq = looped ? fullSeq : (liveQ?.ids ?? rotationIds(S))
  const seg = looped && liveQ ? segmentAt(fullSeq, S.rotation?.at) : null
  // A loop the app makes has no name of its own: Home shows it as 'Rotation' in the language on
  // screen. Stored as text, it stayed in the language it was made in (QA 2026-10-06).
  const seqLabel = liveQ?.label || S.rotation?.label || ''
  // Ownership, not presence: a planner's queue has no rotationId, or one that does not match the
  // saved rotation here — that's what makes it someone else's to write, not this app's.
  const managed = !!liveQ && !!S.rotation && liveQ.rotationId === S.rotation.id
  const external = !!liveQ && !managed
  const recovery = queueRecovery(S)
  const qv = liveQ ? queueView(S, todayISO()) : null

  // "How you train" is the same switch as Settings' (lib/rotation.js chooseRotation /
  // chooseFixedWeek), on the same keys. Leaving a running loop asks first: its progress goes,
  // the loop itself and the weekdays stay. With nothing running there is nothing to lose.
  const setMode = (v: ScheduleMode) => {
    if (v === mode) return
    if (v === 'rotation') {
      update((s) => {
        chooseRotation(s)
      })
      return
    }
    if (!liveQ) {
      update((s) => {
        chooseFixedWeek(s)
      })
      return
    }
    confirmSheet({
      title: 'Back to a fixed week?',
      message: 'The loop stops. Your weekdays stay as they are, and the loop is saved for later.',
      confirmText: 'Use Fixed Week',
      onConfirm: () =>
        update((s) => {
          chooseFixedWeek(s)
        }),
    })
  }

  const setSeq = (ids: string[]) =>
    update((s) => {
      // Emptying the sequence stops the pass but stays on Rotation with an empty loop ('No rotation
      // yet'), so taking out the last routine to swap it for another never throws you onto the
      // weekday grid. Leaving the rotation is the 'How you train' switch's job.
      if (ids.length) saveRotation(s, ids, seqLabel)
      else {
        stopPass(s)
        if (s.rotation) s.rotation = { ...s.rotation, sequence: [] }
        s.scheduleMode = 'rotation'
      }
    })
  const loopReorder = useListReorder(seq.length, (from, to) => setSeq(moved(seq, from, to)))
  const takeOut = (at: number) => takeOutOfLoop(at, setSeq, seq, seqLabel)
  const swipe = workoutControls(S).swipeSets && !external
  // Any routine, also one already in the loop (A → B → C → B), and rest days (#536).
  const addToSeq = () =>
    menuSheet({
      title: 'Add to the rotation',
      items: [
        ...(seq.length
          ? [
              {
                icon: 'moon',
                label: 'Rest day',
                sub: 'A day off before the next one',
                onClick: () => setSeq([...seq, REST]),
              },
            ]
          : []),
        ...S.routines.map((r) => ({
          icon: glyphOf(r.emoji),
          label: r.name,
          sub: seq.includes(r.id) ? 'Already in the loop: adds it again' : undefined,
          onClick: () => setSeq([...seq, r.id]),
        })),
      ],
    })
  // The only path from a coach-written queue into a managed one: behind a confirmation that says
  // what happens — the coach gives up control: this app owns the queue and refills it itself, and a
  // later week written by the coach's app simply replaces it (the whole queue object, token and all).
  // The rotation takes a name of its own here rather than the planner's (e.g. "US W1") — that
  // name is this one pass's, and refillAfter would otherwise repeat it on every pass after it.
  // A loop of your own saved here is overwritten by the adoption, so the confirm says so.
  const ownSeq = S.rotation?.sequence || []
  const replacesOwn = ownSeq.length > 0 && (ownSeq.length !== seq.length || ownSeq.some((id, i) => id !== seq[i]))
  const adopt = () =>
    confirmSheet({
      title: 'Use this rotation?',
      message:
        'Your coach gives up control of this week: openGym owns the queue from here on and repeats these sessions by itself once they are all done. A new week from the coach’s app would replace this rotation.' +
        (replacesOwn ? ' ' + 'Your own loop gets replaced.' : ''),
      confirmText: 'Use this rotation',
      onConfirm: () =>
        update((s) => {
          saveRotation(s, seq.slice(), '')
        }),
    })

  const ws = weekStartOf(S)
  const todayDow = new Date().getDay()
  const routineOf = (id: string) => S.routines.find((x) => x.id === id)
  const dayRoutines = (d: number): Routine[] =>
    dayIds(S.week[d])
      .map(routineOf)
      .filter((r): r is Routine => !!r)
  // One weekday: what is on it at a glance, and a tap to change it (dayAssignSheet picks one
  // routine, several for a combined day, or a rest day).
  const dayRow = (d: number, rs = dayRoutines(d)) => {
    return (
      <div key={d} className="item plan-day" data-day={d} aria-label={DAYN[d]} {...tappable(() => dayAssignSheet(d))}>
        <span className={'plan-day-n' + (d === todayDow ? ' today' : '')} aria-hidden="true">
          {DAYS[d]}
        </span>
        <span className={'lrow-i' + (rs.length ? '' : ' rest')}>
          <Icon name={rs.length ? glyphOf(rs[0]?.emoji) : 'moon'} />
        </span>
        <div className="grow">
          <div className="tt">{rs.length ? deriveSessionName(rs.map((r) => r.name)) : 'Rest day'}</div>
          <div className="ss">
            {rs.length === 1
              ? exCount(rs[0]?.ex.length ?? 0)
              : rs.length
                ? routineCount(rs.length)
                : 'Tap to plan something'}
          </div>
        </div>
        {rs.length > 0 && <MiniBodyMap routines={rs} body={S.body} tour="plan-body" />}
        <Icon name="chevronRight" className="chev" />
      </div>
    )
  }
  // Beside a loop, a weekday shows only what it adds to it: a routine that is in the loop already
  // is the loop's session, the same rule Home follows (effectiveRoutineIds, history.ts).
  const extraRoutines = (d: number) => dayRoutines(d).filter((r) => !seq.includes(r.id))
  const plannedDays = weekOrder(ws).filter((d) => extraRoutines(d).length)
  const doneCount = qv ? qv.items.filter((i) => i.state === 'done').length : 0
  const stateWord = (item: QueueItem) =>
    item.state === 'pinned' ? fmtDate(item.on, true) : { done: 'Done', next: 'Up next', later: 'Later' }[item.state]
  const editing = editLoop && !external

  return (
    <>
      <Section
        className="plan-mode"
        tour="plan-mode"
        footer={
          mode === 'rotation'
            ? 'Routines in a loop. Whatever is next stays next until you train it, whatever the day.'
            : 'The same routines on the same weekdays, every week.'
        }
      >
        <Row icon="repeat" iconTint="var(--orange)" title="How you train">
          {/* A planner's own queue is not this app's to switch off: text, not a control. */}
          {external ? (
            <span className="small dim plan-mode-locked">Rotation · Externally managed</span>
          ) : (
            <Segmented
              className="seg-inline"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'week', label: 'Fixed Week' },
                { value: 'rotation', label: 'Rotation' },
              ]}
            />
          )}
        </Row>
      </Section>

      {!S.routines.length && (
        <EmptyState
          className={'plan-empty ' + stylex.props(styles.planEmpty).className}
          icon="clipboard"
          title="No routines yet."
          text="Make one, or grab the starter plan to get going."
        >
          <Button variant="tinted" icon="clipboard" onClick={starterPlanSheet}>
            Load starter plan
          </Button>
          <Button variant="plain" icon="plus" onClick={() => newRoutine(update, nav)}>
            New routine
          </Button>
          {/* Workouts but no routines, an imported history mostly (#1010): start from those. */}
          {routineSources(S.workouts, 1).length > 0 && (
            <Button
              variant="plain"
              icon="history"
              onClick={() => routineFromWorkoutSheet((id) => nav('/plan/r/' + id))}
            >
              From a past workout
            </Button>
          )}
        </EmptyState>
      )}

      {/* A queue payload that arrived unusable: a fix-up, shown whichever way you train. Giving it
        up also gives up S.scheduleMode='rotation', or the loop would sit there with no queue. */}
      {recovery && (
        <div className="empty">
          This rotation couldn’t be read. Another device may have written it.
          <div style={{ marginTop: 10 }}>
            <Button
              size="sm"
              variant="tinted"
              aria-label="Discard it"
              onClick={() =>
                update((s) => {
                  s.queue = null
                  s.scheduleMode = 'week'
                })
              }
            >
              Discard it
            </Button>
          </div>
        </div>
      )}

      {mode === 'week' ? (
        <>
          <h4 className="sec">This week</h4>
          <div className="list plan-week" data-tour="plan-week">
            {weekOrder(ws).map((d) => dayRow(d))}
          </div>
          <p className="sect-f">Want two routines on one day? Tap the day and pick both.</p>
        </>
      ) : (
        <div className="rotation">
          <div className="row between plan-sec-h">
            <h4 className="sec">
              The loop
              {external && (
                <span className="tag" style={{ marginInlineStart: 8 }}>
                  Externally managed
                </span>
              )}
            </h4>
            {/* A coach's own queue is read-only here: the one way to change what it holds is to
            adopt it first ("Use this rotation" below), never a tap on one of its rows. */}
            {!external && (
              <div className="row plan-sec-acts" style={{ gap: 6 }}>
                {seq.length > 0 && (
                  <button className="plan-textbtn" aria-pressed={editLoop} onClick={() => setEditLoop((e) => !e)}>
                    {editLoop ? 'Done' : 'Edit'}
                  </button>
                )}
                <Button
                  size="sm"
                  variant="tinted"
                  icon="plus"
                  data-tour="plan-loop-add"
                  aria-label="Add routine to the rotation"
                  disabled={!S.routines.length}
                  onClick={addToSeq}
                >
                  Add
                </Button>
              </div>
            )}
          </div>
          {seq.length ? (
            <div className="list plan-loop" ref={loopReorder.listRef}>
              {seq.map((id, i) => {
                const rest = id === REST
                const r = rest ? null : routineOf(id)
                // In a loop with rests or repeats the pass is the running segment: only its rows have
                // a state, the rest of the loop is still ahead.
                const item = seg
                  ? i >= seg.start && i < seg.start + seg.ids.length
                    ? qv?.items[i - seg.start]
                    : null
                  : qv?.items[i]
                const key = looped ? i + ':' + id : id
                // The loop's swipe is remove-only (v1.3.11): a routine is in the loop once, so there is
                // nothing to copy. The row the reorder measures is the swipe's outer element.
                const reorderProps = { 'data-reorder-row': '', style: loopReorder.rowStyle(i) }
                const name = rest ? 'Rest day' : (r?.name ?? id)
                // A loop may hold a routine or a rest day more than once: its place tells them apart (P4).
                const sayName = seq.filter((x) => x === id).length > 1 ? `${i + 1}. ${name}` : name
                const row = (
                  <div
                    key={swipe ? undefined : key}
                    {...(swipe ? {} : reorderProps)}
                    className={
                      'item rotation-row' + (item?.state === 'done' ? ' is-done' : '') + (rest ? ' is-rest' : '')
                    }
                  >
                    {editing && (
                      <button
                        className={'plan-minus ' + stylex.props(styles.planMinus).className}
                        aria-label={`Remove ${said(sayName)}`}
                        title="Remove"
                        onClick={() => takeOut(i)}
                      >
                        <Icon name="minus" />
                      </button>
                    )}
                    <span className={'plan-order' + (item?.state === 'next' ? ' next' : '')}>
                      {item?.state === 'done' ? <Icon name="check" /> : i + 1}
                    </span>
                    <span className={'lrow-i' + (rest ? ' rest' : '')}>
                      <Icon name={rest ? 'moon' : glyphOf(r?.emoji)} />
                    </span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="tt">{name}</div>
                      <div className="ss">
                        {item
                          ? stateWord(item)
                          : rest
                            ? 'A day off before the next one'
                            : r
                              ? exCount(r.ex.length)
                              : ''}
                      </div>
                    </div>
                    {r && !rest && !editing && <MiniBodyMap routines={[r]} body={S.body} />}
                    {editing && seq.length > 1 && (
                      <button
                        className={'plan-handle ' + stylex.props(styles.planHandle).className}
                        aria-label={`Move ${said(sayName)}`}
                        title="Drag to reorder"
                        {...loopReorder.handle(i)}
                      >
                        <Icon name="chevronsUpDown" />
                      </button>
                    )}
                  </div>
                )
                return swipe ? (
                  <SwipeRow
                    key={key}
                    {...reorderProps}
                    className="swrow-item"
                    deleteLabel="Remove"
                    deleteName={`Remove ${said(sayName)}`}
                    deleteIcon="minus"
                    onDelete={() => takeOut(i)}
                  >
                    {row}
                  </SwipeRow>
                ) : (
                  row
                )
              })}
            </div>
          ) : (
            <div className="empty">
              No rotation yet. Add routines in the order you want to train them. The first one you haven’t logged stays
              up next.
            </div>
          )}
          {seq.length > 0 && (
            <p className="sect-f">
              {qv
                ? (qv.waiting
                    ? looped
                      ? `Rest day. The loop goes on ${fmtDate(qv.startsOn, true)}.`
                      : `Next round starts ${fmtDate(qv.startsOn, true)}.`
                    : `${doneCount} of ${qv.items.length} done this round.`) + ' '
                : ''}
              {external
                ? ''
                : editing
                  ? 'Drag to reorder. Tap the minus to take one out.'
                  : 'Trained out of order? Just pick another routine on Home.'}
            </p>
          )}
          <div className="row" style={{ gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
            {external && (
              <Button size="sm" variant="tinted" aria-label="Use this rotation" onClick={adopt}>
                Use this rotation
              </Button>
            )}
            {/* Throws the current round away and starts the saved loop again today; nothing logged
            before this moment counts for it (startNewPass, the strict pass). */}
            {!!liveQ && !external && (
              <Button
                size="sm"
                icon="reset"
                aria-label="Start the loop over"
                onClick={() =>
                  update((s) => {
                    startNewPass(s)
                  })
                }
              >
                Start the loop over
              </Button>
            )}
            {/* Rotation chosen and a loop saved, but no round running (it was stopped elsewhere). */}
            {!liveQ && !recovery && seq.length > 0 && (
              <Button
                size="sm"
                variant="tinted"
                icon="play"
                aria-label="Start the loop"
                onClick={() =>
                  update((s) => {
                    startPass(s)
                  })
                }
              >
                Start the loop
              </Button>
            )}
          </div>
          {/* The weekday routines ride along beside a loop (effectiveRoutineIds, history.ts) and feed
          the same tally (weekTally, queue.ts), so the days that still add one stay in sight; a
          day whose only routines are in the loop already adds nothing and is left out. */}
          {plannedDays.length > 0 && (
            <>
              <h4 className="sec">Also on fixed days</h4>
              <div className="list plan-week">{plannedDays.map((d) => dayRow(d, extraRoutines(d)))}</div>
              <p className="sect-f">These count on top of the loop. Tap a day to change or clear it.</p>
            </>
          )}
        </div>
      )}

      {/* Weekly muscle volume is analysis: it moved to Stats, next to Muscle balance. Stats only
        shows that card once there is a routine, so the link waits for one too. */}
      {S.routines.length > 0 && (
        <Section className={'plan-link ' + stylex.props(styles.planLink).className}>
          <Row
            icon="chart"
            iconTint="var(--indigo)"
            title="Weekly muscle volume"
            subtitle="Now in Stats, next to Muscle balance"
            accessory="chevron"
            onClick={() => nav('/stats?focus=weekly-volume')}
          />
        </Section>
      )}
    </>
  )
}

/* ================================ Routines ================================ */

function Routines({ S, update, nav }: Omit<ScheduleProps, 'mode'>) {
  const [edit, setEdit] = useState(false)
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null)
  // Which folders are open on this device (lib/routine-folders.js), keyed by lower-case name.
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({})
  const toggleFolder = (f: string, open: boolean) => {
    setFolderOpen(f, open)
    setOpenFolders((o) => ({ ...o, [f.toLowerCase()]: open }))
  }
  const swipe = workoutControls(S).swipeSets
  const routines = S.routines
  // The order of this list is the order of `S.routines`, and every other screen reads the same
  // array (the Start screen, the day sheets, the routine pickers), so moving a routine here moves
  // it everywhere (#142). Reordering lives behind Edit, like on an iPhone.
  const reorder = useListReorder(routines.length, (from, to) =>
    update((s) => {
      if (to < 0 || to >= s.routines.length) return
      const [m] = s.routines.splice(from, 1)
      if (m) s.routines.splice(to, 0, m)
    }),
  )

  const addRoutine = () => newRoutine(update, nav)
  // The same delete as RoutineEdit's "Delete routine" button (lib/routines.js), with an Undo in
  // place of its confirm (v1.3.11): the swipe and the edit-mode minus both land here.
  const remove = (r: Routine) => deleteRoutineWithUndo(r.id)
  // The swipe's other side: a copy right below the original, named the way "Copy routine" names
  // one, and staying on this list rather than opening it.
  const duplicate = (r: Routine) => {
    const copy = copyRoutine(r, 'Copy')
    update((s) => {
      const at = s.routines.findIndex((x) => x.id === r.id)
      s.routines.splice(at < 0 ? s.routines.length : at + 1, 0, copy)
    })
    setFlash({ id: copy.id, n: ++flashSeq })
    // With its own Undo: the toast takes the place of any Undo still showing (one toast at a
    // time), so the newest swipe is at least the one you can take back.
    useUI.getState().toast(`Copied as “${copy.name}”.`, {
      action: 'Undo',
      onAction: () => {
        update((s) => {
          if (s.routines.some((x) => x.id === copy.id)) deleteRoutine(s, copy.id)
        })
      },
    })
  }
  // The weekdays a routine is on, short, in the order the week runs.
  const order = weekOrder(weekStartOf(S))
  const daysOf = (id: string) => order.filter((d) => dayIds(S.week[d]).includes(id)).map((d) => DAYS[d])
  // A routine a trainer assigned or changed says who (docs/TRAINERS.md, `_by`).
  const sub = (r: Routine) =>
    [
      exCount(r.ex.length),
      daysOf(r.id).join(', '),
      r._by?.kind === 'trainer' && r._by.name ? `from ${r._by.name}` : null,
      edit ? folderOf(r) : null,
    ]
      .filter(Boolean)
      .join(' · ')

  return (
    <>
      <div className="row between plan-sec-h plan-routines-bar">
        {routines.length > 0 ? (
          <button className="plan-textbtn" aria-pressed={edit} onClick={() => setEdit((e) => !e)}>
            {edit ? 'Done' : 'Edit'}
          </button>
        ) : (
          <span />
        )}
        <Button size="sm" variant="tinted" icon="plus" data-tour="plan-new" onClick={addRoutine}>
          New routine
        </Button>
      </div>
      {routines.length ? (
        <>
          {edit ? (
            <div className="list routine-list plan-routines is-editing" ref={reorder.listRef}>
              {routines.map((r, i) => (
                <div key={r.id} data-reorder-row className="item plan-routine" style={reorder.rowStyle(i)}>
                  <button
                    className={'plan-minus ' + stylex.props(styles.planMinus).className}
                    aria-label={`Delete ${r.name}`}
                    title="Delete routine"
                    onClick={() => remove(r)}
                  >
                    <Icon name="minus" />
                  </button>
                  <span className="lrow-i">
                    <Icon name={glyphOf(r.emoji)} />
                  </span>
                  <div className="grow">
                    <div className="tt">{r.name}</div>
                    <div className="ss">{sub(r)}</div>
                  </div>
                  {routines.length > 1 && (
                    <button
                      className={'plan-handle ' + stylex.props(styles.planHandle).className}
                      aria-label={`Move ${r.name}`}
                      title="Drag to reorder"
                      {...reorder.handle(i)}
                    >
                      <Icon name="chevronsUpDown" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            // Starred routines first, under Favourites (#327, lib/routine-favs.ts): out of their
            // folder while starred, so each routine shows once. Edit still orders S.routines itself.
            [
              ...(routines.some(isFavRoutine)
                ? [{ folder: '', fav: true, routines: routines.filter(isFavRoutine) }]
                : []),
              ...groupRoutines(routines.filter((r) => !isFavRoutine(r))).map((g) => ({ ...g, fav: false })),
            ].map((g) => {
              if (!g.routines.length) return null
              const open = !g.folder || (openFolders[g.folder.toLowerCase()] ?? folderOpen(g.folder))
              const list = open && (
                <div
                  key={'l' + (g.fav ? '*' : g.folder)}
                  className="list routine-list plan-routines"
                  data-folder={g.folder || undefined}
                  data-favs={g.fav || undefined}
                >
                  {g.routines.map((r) => {
                    const row = (
                      <div key={r.id} className="item plan-routine" {...tappable(() => nav('/plan/r/' + r.id))}>
                        <span className="lrow-i">
                          <Icon name={glyphOf(r.emoji)} />
                        </span>
                        <div className="grow">
                          <div className="tt">
                            {isFavRoutine(r) && <Icon name="starFill" className="fav-star" />}
                            {r.name}
                          </div>
                          <div className="ss">{sub(r)}</div>
                        </div>
                        <MiniBodyMap routines={[r]} body={S.body} />
                        <Icon name="chevronRight" className="chev" />
                      </div>
                    )
                    // Swipe (v1.3.11, Settings → Swipe actions): toward the start deletes with an Undo,
                    // toward the end duplicates. Edit's minus and the routine's own page stay the way in
                    // for a keyboard and a screen reader.
                    return swipe ? (
                      <SwipeRow
                        key={r.id}
                        className="swrow-item"
                        copyLabel="Duplicate"
                        deleteName={`Delete ${said(r.name)}`}
                        copyName={nameIn(r.name, 'Duplicate')}
                        onDelete={() => remove(r)}
                        onCopy={() => duplicate(r)}
                        flash={flash?.id === r.id ? flash.n : 0}
                      >
                        {row}
                      </SwipeRow>
                    ) : (
                      row
                    )
                  })}
                </div>
              )
              if (g.fav)
                return (
                  <div key="favs" className="plan-folder-sect plan-favs">
                    <h4 className="sec plan-favs-h">
                      <Icon name="starFill" className="fav-star" />
                      Favourites
                    </h4>
                    {list}
                  </div>
                )
              if (!g.folder) return list
              // A folder's header folds its routines away; where it was left is remembered here.
              return (
                <div key={'f' + g.folder} className="plan-folder-sect">
                  <button
                    type="button"
                    className="plan-folder"
                    aria-expanded={open}
                    onClick={() => toggleFolder(g.folder, !open)}
                  >
                    <Icon name="folder" />
                    <span className="grow">{g.folder}</span>
                    <span className="n">{g.routines.length}</span>
                    <Icon name="chevronRight" className="chev" />
                  </button>
                  {list}
                </div>
              )
            })
          )}
          <p className="sect-f">
            {edit
              ? 'Drag to reorder. Tap the minus to delete.'
              : 'Tap a routine to edit it. Reorder and delete are behind Edit.'}
          </p>
        </>
      ) : (
        <>
          <EmptyState icon="clipboard" title="No routines yet." text="Make one, or grab the starter plan to get going.">
            <Button variant="tinted" icon="clipboard" onClick={starterPlanSheet}>
              Load starter plan
            </Button>
          </EmptyState>
        </>
      )}
    </>
  )
}
