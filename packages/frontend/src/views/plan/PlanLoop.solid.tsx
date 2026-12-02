/** @jsxImportSource @solidjs/web */
// Plan → Schedule in Rotation: the loop (add, Edit to reorder and remove, Start the loop over),
// with the weekdays that still add a routine beside it. migration-plan.md, C7a.
import { createMemo, createSignal, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { fmtDate } from '../../lib/format.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { moved } from '../../lib/list-reorder-core.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { saveRotation, startNewPass, startPass, stopPass, REST } from '../../lib/rotation.ts'
import { createListReorder } from '../../primitives/create-list-reorder.ts'
import { Button } from '../../components/ui.solid.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import type { Routine } from '../../lib/domain-types.ts'
import type { LoopModel } from './plan-model.ts'
import { takeOutOfLoop } from './plan-undo.ts'
import LoopRow from './LoopRow.solid.tsx'
import PlanDayRow from './PlanDayRow.solid.tsx'

const update: ReturnType<typeof useStore.getState>['update'] = (mut) => useStore.getState().update(mut)

export default function PlanLoop(props: {
  m: LoopModel
  dayRoutines: (d: number) => Routine[]
  order: number[]
  todayDow: number
}) {
  const S = useStore.select((s) => s.S)
  const [editLoop, setEditLoop] = createSignal(false)
  const seq = () => props.m.seq
  const external = () => props.m.external
  const setSeq = (ids: string[]) =>
    update((s) => {
      // Emptying the sequence stops the pass but stays on Rotation with an empty loop ('No rotation
      // yet'), so taking out the last routine to swap it for another never throws you onto the
      // weekday grid. Leaving the rotation is the 'How you train' switch's job.
      if (ids.length) saveRotation(s, ids, props.m.seqLabel)
      else {
        stopPass(s)
        if (s.rotation) s.rotation = { ...s.rotation, sequence: [] }
        s.scheduleMode = 'rotation'
      }
    })
  const reorder = createListReorder(
    () => seq().length,
    (from, to) => setSeq(moved(seq(), from, to)),
  )
  const takeOut = (at: number) => takeOutOfLoop(at, setSeq, seq(), props.m.seqLabel)
  const swipe = createMemo(() => workoutControls(S()).swipeSets && !external())
  // Any routine, also one already in the loop (A → B → C → B), and rest days (#536).
  const addToSeq = () => {
    const ids = seq()
    menuSheet({
      title: 'Add to the rotation',
      items: [
        ...(ids.length
          ? [
              {
                icon: 'moon',
                label: 'Rest day',
                sub: 'A day off before the next one',
                onClick: () => setSeq([...ids, REST]),
              },
            ]
          : []),
        ...useStore.getState().S.routines.map((r) => ({
          icon: glyphOf(r.emoji),
          label: r.name,
          sub: ids.includes(r.id) ? 'Already in the loop: adds it again' : undefined,
          onClick: () => setSeq([...ids, r.id]),
        })),
      ],
    })
  }
  // The only path from a coach-written queue into a managed one: behind a confirmation that says
  // what happens — the coach gives up control: this app owns the queue and refills it itself, and a
  // later week written by the coach's app simply replaces it (the whole queue object, token and all).
  // The rotation takes a name of its own here rather than the planner's (e.g. "US W1") — that
  // name is this one pass's, and refillAfter would otherwise repeat it on every pass after it.
  // A loop of your own saved here is overwritten by the adoption, so the confirm says so.
  const adopt = () => {
    const ids = seq()
    const ownSeq = useStore.getState().S.rotation?.sequence || []
    const replacesOwn = ownSeq.length > 0 && (ownSeq.length !== ids.length || ownSeq.some((id, i) => id !== ids[i]))
    confirmSheet({
      title: 'Use this rotation?',
      message:
        'Your coach gives up control of this week: RepLedger owns the queue from here on and repeats these sessions by itself once they are all done. A new week from the coach’s app would replace this rotation.' +
        (replacesOwn ? ' ' + 'Your own loop gets replaced.' : ''),
      confirmText: 'Use this rotation',
      onConfirm: () =>
        update((s) => {
          saveRotation(s, ids.slice(), '')
        }),
    })
  }

  // Beside a loop, a weekday shows only what it adds to it: a routine that is in the loop already
  // is the loop's session, the same rule Home follows (effectiveRoutineIds, history.ts).
  const extraRoutines = (d: number) => props.dayRoutines(d).filter((r) => !seq().includes(r.id))
  const plannedDays = createMemo(() => props.order.filter((d) => extraRoutines(d).length))
  const editing = () => editLoop() && !external()
  // One row per place; a loop with rests or repeats tells its places apart by index (as React's key).
  const rows = createMemo(() =>
    seq().map((id, i) => ({
      id,
      i,
      key: props.m.looped ? i + ':' + id : id,
      twice: seq().filter((x) => x === id).length > 1,
    })),
  )
  const footer = () => {
    const { qv, looped } = props.m
    const doneCount = qv ? qv.items.filter((i) => i.state === 'done').length : 0
    const round = qv
      ? (qv.waiting
          ? looped
            ? `Rest day. The loop goes on ${fmtDate(qv.startsOn, true)}.`
            : `Next round starts ${fmtDate(qv.startsOn, true)}.`
          : `${doneCount} of ${qv.items.length} done this round.`) + ' '
      : ''
    const hint = external()
      ? ''
      : editing()
        ? 'Drag to reorder. Tap the minus to take one out.'
        : 'Trained out of order? Just pick another routine on Home.'
    return round + hint
  }

  return (
    <div class="rotation">
      <div class="row between plan-sec-h">
        <h4 class="sec">
          The loop
          <Show when={external()}>
            <span class="tag" style={{ 'margin-inline-start': '8px' }}>
              Externally managed
            </span>
          </Show>
        </h4>
        {/* A coach's own queue is read-only here: the one way to change what it holds is to
          adopt it first ("Use this rotation" below), never a tap on one of its rows. */}
        <Show when={!external()}>
          <div class="row plan-sec-acts" style={{ gap: '6px' }}>
            <Show when={seq().length > 0}>
              <button
                class="plan-textbtn"
                aria-pressed={editLoop() ? 'true' : 'false'}
                onClick={() => setEditLoop((e) => !e)}
              >
                {editLoop() ? 'Done' : 'Edit'}
              </button>
            </Show>
            <Button
              size="sm"
              variant="tinted"
              icon="plus"
              data-tour="plan-loop-add"
              aria-label="Add routine to the rotation"
              disabled={!S().routines.length}
              onClick={addToSeq}
            >
              Add
            </Button>
          </div>
        </Show>
      </div>
      <Show
        when={seq().length}
        fallback={
          <div class="empty">
            No rotation yet. Add routines in the order you want to train them. The first one you haven’t logged stays up
            next.
          </div>
        }
      >
        <div class="list plan-loop" ref={reorder.listRef}>
          <For each={rows()} keyed={(x) => x.key}>
            {(x) => (
              <LoopRow
                id={x().id}
                i={x().i}
                twice={x().twice}
                m={props.m}
                editing={editing()}
                swipe={swipe()}
                reorder={reorder}
                takeOut={takeOut}
              />
            )}
          </For>
        </div>
      </Show>
      <Show when={seq().length > 0}>
        <p class="sect-f">{footer()}</p>
      </Show>
      <div class="row" style={{ gap: '8px', 'margin-top': '4px', 'flex-wrap': 'wrap' }}>
        <Show when={external()}>
          <Button size="sm" variant="tinted" aria-label="Use this rotation" onClick={adopt}>
            Use this rotation
          </Button>
        </Show>
        {/* Throws the current round away and starts the saved loop again today; nothing logged
          before this moment counts for it (startNewPass, the strict pass). */}
        <Show when={!!props.m.liveQ && !external()}>
          <Button
            size="sm"
            icon="reset"
            aria-label="Start the loop over"
            onClick={() => update((s) => void startNewPass(s))}
          >
            Start the loop over
          </Button>
        </Show>
        {/* Rotation chosen and a loop saved, but no round running (it was stopped elsewhere). */}
        <Show when={!props.m.liveQ && !props.m.recovery && seq().length > 0}>
          <Button
            size="sm"
            variant="tinted"
            icon="play"
            aria-label="Start the loop"
            onClick={() => update((s) => void startPass(s))}
          >
            Start the loop
          </Button>
        </Show>
      </div>
      {/* The weekday routines ride along beside a loop (effectiveRoutineIds, history.ts) and feed
        the same tally (weekTally, queue.ts), so the days that still add one stay in sight; a
        day whose only routines are in the loop already adds nothing and is left out. */}
      <Show when={plannedDays().length > 0}>
        <h4 class="sec">Also on fixed days</h4>
        <div class="list plan-week">
          <For each={plannedDays()} keyed={false}>
            {(d) => <PlanDayRow day={d()} routines={extraRoutines(d())} today={d() === props.todayDow} />}
          </For>
        </div>
        <p class="sect-f">These count on top of the loop. Tap a day to change or clear it.</p>
      </Show>
    </div>
  )
}
