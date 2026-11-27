/** @jsxImportSource @solidjs/web */
// Plan → Schedule (migration-plan.md, C7a): how you train, then the weekdays or the loop.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { nav } from '../../lib/nav.ts'
import { weekOrder, weekStartOf } from '../../lib/format.ts'
import { chooseRotation, chooseFixedWeek } from '../../lib/rotation.ts'
import { routineSources } from '../../lib/session-routines.ts'
import { sx } from '../../solid/sx.ts'
import EmptyState from '../../components/EmptyState.solid.tsx'
import { Button, Row, Section, Segmented } from '../../components/ui.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { starterPlanSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import type { Routine, ScheduleMode } from '../../lib/domain-types.ts'
import { styles } from '../Plan.styles.ts'
import { dayIds, loopModel, newRoutine } from './plan-model.ts'
import { routineFromWorkoutSheet } from './react-plan-parts.ts'
import PlanDayRow from './PlanDayRow.solid.tsx'
import PlanLoop from './PlanLoop.solid.tsx'

const update: ReturnType<typeof useStore.getState>['update'] = (mut) => useStore.getState().update(mut)

export default function PlanSchedule(props: { mode: ScheduleMode }) {
  const S = useStore.select((s) => s.S)
  const m = createMemo(() => loopModel(S()))
  const external = () => m().external

  // "How you train" is the same switch as Settings' (lib/rotation.js chooseRotation /
  // chooseFixedWeek), on the same keys. Leaving a running loop asks first: its progress goes,
  // the loop itself and the weekdays stay. With nothing running there is nothing to lose.
  const setMode = (v: ScheduleMode) => {
    if (v === props.mode) return
    if (v === 'rotation') {
      update((s) => {
        chooseRotation(s)
      })
      return
    }
    if (!m().liveQ) {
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

  const order = createMemo(() => weekOrder(weekStartOf(S())))
  const todayDow = new Date().getDay()
  const dayRoutines = (d: number): Routine[] => {
    const st = S()
    return dayIds(st.week[d])
      .map((id) => st.routines.find((x) => x.id === id))
      .filter((r): r is Routine => !!r)
  }
  const hasRoutines = () => S().routines.length > 0

  return (
    <>
      <Section
        class="plan-mode"
        tour="plan-mode"
        footer={
          props.mode === 'rotation'
            ? 'Routines in a loop. Whatever is next stays next until you train it, whatever the day.'
            : 'The same routines on the same weekdays, every week.'
        }
      >
        <Row icon="repeat" iconTint="var(--orange)" title="How you train">
          {/* A planner's own queue is not this app's to switch off: text, not a control. */}
          <Show
            when={!external()}
            fallback={<span class="small dim plan-mode-locked">Rotation · Externally managed</span>}
          >
            <Segmented
              class="seg-inline"
              value={props.mode}
              onChange={setMode}
              options={[
                { value: 'week', label: 'Fixed Week' },
                { value: 'rotation', label: 'Rotation' },
              ]}
            />
          </Show>
        </Row>
      </Section>

      <Show when={!hasRoutines()}>
        <EmptyState
          {...sx('plan-empty', styles.planEmpty)}
          icon="clipboard"
          title="No routines yet."
          text="Make one, or grab the starter plan to get going."
        >
          <Button variant="tinted" icon="clipboard" onClick={starterPlanSheet}>
            Load starter plan
          </Button>
          <Button variant="plain" icon="plus" onClick={newRoutine}>
            New routine
          </Button>
          {/* Workouts but no routines, an imported history mostly (#1010): start from those. */}
          <Show when={routineSources(S().workouts, 1).length > 0}>
            <Button
              variant="plain"
              icon="history"
              onClick={() => routineFromWorkoutSheet((id) => nav('/plan/r/' + id))}
            >
              From a past workout
            </Button>
          </Show>
        </EmptyState>
      </Show>

      {/* A queue payload that arrived unusable: a fix-up, shown whichever way you train. Giving it
        up also gives up S.scheduleMode='rotation', or the loop would sit there with no queue. */}
      <Show when={m().recovery}>
        <div class="empty">
          This rotation couldn’t be read. Another device may have written it.
          <div style={{ 'margin-top': '10px' }}>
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
      </Show>

      <Show
        when={props.mode === 'week'}
        fallback={<PlanLoop m={m()} dayRoutines={dayRoutines} order={order()} todayDow={todayDow} />}
      >
        <h4 class="sec">This week</h4>
        <div class="list plan-week" data-tour="plan-week">
          <For each={order()} keyed={false}>
            {(d) => <PlanDayRow day={d()} routines={dayRoutines(d())} today={d() === todayDow} />}
          </For>
        </div>
        <p class="sect-f">Want two routines on one day? Tap the day and pick both.</p>
      </Show>

      {/* Weekly muscle volume is analysis: it moved to Stats, next to Muscle balance. Stats only
        shows that card once there is a routine, so the link waits for one too. */}
      <Show when={hasRoutines()}>
        <Section {...sx('plan-link', styles.planLink)}>
          <Row
            icon="chart"
            iconTint="var(--indigo)"
            title="Weekly muscle volume"
            subtitle="Now in Stats, next to Muscle balance"
            accessory="chevron"
            onClick={() => nav('/stats?focus=weekly-volume')}
          />
        </Section>
      </Show>
    </>
  )
}
