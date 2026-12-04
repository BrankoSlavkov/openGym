/** @jsxImportSource @solidjs/web */
import { nav } from '../../lib/nav.ts'
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { MONDAY, SUNDAY, weekStartOf } from '../../lib/format.ts'
import { scheduleModeOf, chooseFixedWeek, chooseRotation } from '../../lib/rotation.ts'
import { queueOf } from '../../lib/queue.ts'
import { weekTargetOf } from '../../lib/week-left.ts'
import { muscleTargetsSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { starterPlanSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { Section, Row, SelectRow, Segmented } from '../../components/ui.solid.ts'

// Settings → Plan & schedule.
export default function PlanPage() {
  const update = useStore.getState().update

  const hasQueue = useStore.select(({ S }) => !!queueOf(S))
  const externalQ = useStore.select(({ S }) => {
    const queue = queueOf(S)
    return !!queue && (!S.rotation || queue.rotationId !== S.rotation.id)
  })
  const mode = useStore.select(({ S }) => scheduleModeOf(S))
  const weekStart = useStore.select(({ S }) => weekStartOf(S))
  const weekTarget = useStore.select(({ S }) => weekTargetOf(S))
  // Fixed Week or Rotation. A live queue always wins (scheduleModeOf, lib/rotation.js) — a queue
  // written by a planner switches the app to Rotation on its own — but choosing Rotation with
  // nothing built yet has no queue to derive from, so S.scheduleMode is what keeps it selected
  // (and the weekday grid hidden, on both Home and Plan) until the first routine is added.
  // Fixed Week behaves as on Plan (views/Plan.jsx setMode), with the same words: with no loop
  // running there is nothing to lose and it switches at once; a running loop asks first.
  const setScheduleMode = (v: string) => {
    if (v === mode()) return
    if (v === 'week') {
      // A planner's own queue is never this app's to drop — this control is text-only while one
      // is live (below), but the guard stays here too rather than trust the render alone.
      if (!hasQueue()) {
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
      return
    }
    // The same switch as Plan's "How you train" (lib/rotation.js). With nothing to start (no
    // saved sequence, or a malformed queue Plan has to sort out) the choice holds and you stay
    // here: the page then offers the way to Plan (below), so picking a value never leaves it.
    update((s) => {
      chooseRotation(s)
    })
  }
  return (
    <>
      <Section>
        {/* Fixed Week (S.week) or Rotation (the live queue, lib/queue.js + lib/rotation.js).
            Derived from the queue, never stored. */}
        <Row icon="repeat" iconTint="var(--orange)" title="How you train">
          <Show when={!externalQ()} fallback={<span class="small dim">Rotation · Externally managed</span>}>
            <Segmented
              class="seg-inline"
              options={[
                { value: 'week', label: 'Fixed Week' },
                { value: 'rotation', label: 'Rotation' },
              ]}
              value={mode()}
              onChange={setScheduleMode}
            />
          </Show>
        </Row>
        {/* Rotation chosen with no loop running yet: the loop is built on Plan. */}
        <Show when={mode() === 'rotation' && !hasQueue()}>
          <Row
            icon="calendar"
            iconTint="var(--orange)"
            title="Build your loop in Plan"
            accessory="chevron"
            onClick={() => nav('/plan')}
          />
        </Show>
        {/* A loop has no week of its own: this is the count Home's "2 of 4 left this week" uses
            for it (#753, lib/week-left.js). Off says nothing. */}
        <Show when={mode() === 'rotation' && !externalQ()}>
          <SelectRow
            icon="target"
            iconTint="var(--green)"
            title="Workouts per week"
            value={weekTarget() || 0}
            onChange={(v) =>
              update((s) => {
                s.weekTarget = v || null
              })
            }
            options={[
              { value: 0, label: 'Off', subtitle: 'No weekly countdown on Home.' },
              ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) })),
            ]}
          />
        </Show>
        {/* Monday or Sunday: the Plan list, the Home strip, the calendar grid and every "this
            week" total follow it. Stored as a getDay() index (see lib/format.js). */}
        <Row icon="calendar" iconTint="var(--orange)" title="Week starts on">
          <Segmented
            class="seg-inline"
            options={[
              { value: MONDAY, label: 'Monday' },
              { value: SUNDAY, label: 'Sunday' },
            ]}
            value={weekStart()}
            onChange={(v) =>
              update((s) => {
                s.weekStart = v
              })
            }
          />
        </Row>
      </Section>
      <Section>
        {/* The target range of weekly sets for each main muscle (lib/muscle-targets.js). */}
        <Row
          icon="slider"
          iconTint="var(--teal)"
          title="Weekly sets per muscle"
          subtitle="The range each muscle aims for"
          accessory="chevron"
          onClick={muscleTargetsSheet}
        />
        <Row
          icon="clipboard"
          iconTint="var(--green)"
          title="Load starter plan"
          accessory="chevron"
          onClick={starterPlanSheet}
        />
      </Section>
    </>
  )
}
