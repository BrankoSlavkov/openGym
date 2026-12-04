/** @jsxImportSource @solidjs/web */
// Home's progress row for a coach week (S.queue), in Solid (migration-plan.md, C1; was QueueRow.tsx).
// It stands in for the seven weekday dots while a planner-written queue runs the week, because its
// sessions have no weekday: they are done in order, on whatever days you train. One chip per session
// in slot order; the next undone one is lit, and any undone chip starts its own routine, in whatever
// order the day calls for. A done chip is inert: that session is logged. A session pinned to another
// day (the day sheet, S.dayPlan) is not lit and wears its day instead of a state word; it still
// starts on a tap. Reads through queueView so the words here and the today row (effectiveRoutineIds
// → queueNext) can never disagree about which is next.
import { createMemo, For, Show } from 'solid-js'
import { queueView } from '../lib/queue.ts'
import { effectiveRoutineIds, type PlanState } from '../lib/history.ts'
import { fmtDate } from '../lib/format.ts'
import { sequenceOf, isSimpleSequence } from '../lib/rotation.ts'
import Icon from './Icon.solid.tsx'

const WORD = { done: 'Done', next: 'Up next', later: 'Later' } as const

type View = NonNullable<ReturnType<typeof queueView>>

function statusOf(S: PlanState, today: string, v: View, managed: boolean): string | null {
  const next = v.items.find((i) => i.state === 'next')
  // With every remaining session pinned to its own day nothing floats, so there is no 'next'
  // chip at all; the status line then names the soonest pinned one with its day.
  const pinned = v.items
    .filter((i): i is typeof i & { on: string } => i.state === 'pinned' && typeof i.on === 'string')
    .sort((a, b) => a.on.localeCompare(b.on))[0]
  // "today" only when the today row really offers it: a 'rest' or routine override for today
  // wins over the queue there (effectiveRoutineIds), and this line must not contradict it.
  const shownToday = !!next && effectiveRoutineIds(S, today, today).includes(next.id)
  // A pass this app manages refills itself (lib/rotation.js): "ask the coach" and naming a whole
  // week are a planner's copy, wrong for a pass with no coach and no week shape at all.
  if (v.complete) return managed ? 'Round complete' : 'Week complete, ask the coach'
  // A loop with rest days (#536) waits out a rest the same way a new round waits for its day.
  if (v.waiting)
    return managed
      ? isSimpleSequence(sequenceOf(S))
        ? `Next round starts ${fmtDate(v.startsOn, true)}.`
        : `Rest day. The loop goes on ${fmtDate(v.startsOn, true)}.`
      : `Next week starts ${fmtDate(v.startsOn, true)}`
  if (shownToday) return `Next: ${next.name}, today`
  if (next) return `Next: ${next.name}`
  if (pinned) return `Next: ${pinned.name + ' · ' + fmtDate(pinned.on, true)}`
  return null
}

export default function QueueRow(props: {
  S: PlanState
  today: string
  onStart: (id: string) => void
  managed?: boolean
}) {
  const view = createMemo(() => queueView(props.S, props.today))
  return (
    <Show when={view()}>
      {(v) => (
        <div class="queue">
          <div class="row between" style={{ 'margin-bottom': '8px' }}>
            {/* Your own loop is called 'Rotation' on screen: its saved name is only ever the word itself. */}
            <div class="small muted" style={{ 'font-weight': 500 }}>
              {props.managed ? 'Rotation' : v().label}
            </div>
            {/* Your own loop speaks in rounds, as Plan does; a coach's week keeps its plain count. */}
            <div class="small muted">
              {props.managed
                ? `${v().items.length - v().remaining.length} of ${v().items.length} done this round.`
                : `${v().items.length - v().remaining.length} / ${v().items.length}`}
            </div>
          </div>
          {/* The state word keeps its sentence case ("Up next", as on Plan); a pinned chip's date
            keeps .chip's capitals. Three chips do not fit one phone row: wrap instead. */}
          <div class="chips" style={{ 'flex-wrap': 'wrap' }}>
            <For each={v().items} keyed={false}>
              {(i) => (
                <button
                  class={'chip' + (i().state === 'next' ? ' on' : '')}
                  disabled={i().state === 'done'}
                  onClick={() => props.onStart(i().id)}
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: '5px',
                    opacity: i().state === 'done' ? 0.55 : undefined,
                  }}
                >
                  <Show when={i().state === 'done'}>
                    <Icon name="check" />
                  </Show>
                  {i().name}
                  <span class={'dim' + (i().state === 'pinned' ? '' : ' qstate')}>
                    {i().state === 'pinned' ? fmtDate(i().on, true) : WORD[i().state as keyof typeof WORD]}
                  </span>
                </button>
              )}
            </For>
          </div>
          <div class="small muted queue-status" style={{ 'margin-top': '8px' }}>
            {statusOf(props.S, props.today, v(), !!props.managed)}
          </div>
        </div>
      )}
    </Show>
  )
}
