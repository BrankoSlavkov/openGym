/** @jsxImportSource @solidjs/web */
// Home's first card (migration-plan.md, C1): the running programme, the week (the weekday strip, or
// a coach week's progress row), what is left this week, today's row and the door to the Start screen.
import { createMemo, Match, Show, Switch } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { todayISO } from '../../lib/format.ts'
import { programmeChip } from '../../lib/programmes.ts'
import { workoutsLeft } from '../../lib/week-left.ts'
import { daySessionsStatus } from '../../lib/day-sessions.ts'
import { nav } from '../../lib/nav.ts'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import QueueRow from '../../components/QueueRow.solid.tsx'
import { startOrPreview, startPickerSheet } from '../../components/start/start-sheets.ts'
import { todayOf } from './home-today.ts'
import WeekStrip from './WeekStrip.solid.tsx'
import TodayRow from './TodayRow.solid.tsx'
import SplitRows from './SplitRows.solid.tsx'

// A chip on the coach week's progress row starts that one routine, in any order. A session
// already in progress wins, as on the today row: starting another would overwrite it.
const onQueueStart = (id: string) => {
  if (useStore.getState().S.active) nav('/workout')
  else startOrPreview([id])
}

export default function PlanCard() {
  const S = useStore.select((s) => s.S)
  const active = useStore.select((s) => !!s.S.active)
  const info = createMemo(() => todayOf(S(), todayISO()))
  // A running programme (lib/programmes.js) wrote this week's plan: where it stands, one tap from its screen.
  const progChip = createMemo(() => programmeChip(S()))
  // The week's plan as a countdown (#753, lib/week-left.js): "2 of 4 left this week".
  const left = createMemo(() => workoutsLeft(S(), todayISO()))
  // A weekday trained separately (#908): each of its sessions gets a row of its own below.
  const apart = createMemo(() => (active() ? [] : daySessionsStatus(S(), todayISO()).filter((x) => x.routines.length)))
  return (
    <div class="card">
      <Show when={progChip()}>
        <button type="button" class="chip ichip prog-chip" onClick={() => nav('/plan/programmes')}>
          <Icon name="calendar" />
          <span>{progChip()}</span>
        </button>
      </Show>
      {/* A coach week runs by order, not by weekday, so its progress row stands in for the seven
        dots. The today row below stays as it is: the queue's next session reaches it through
        effectiveRoutineIds like any planned routine. */}
      <Switch fallback={<WeekStrip />}>
        <Match when={info().rotating && info().hasQueue}>
          <QueueRow S={S()} today={todayISO()} onStart={onQueueStart} managed={info().managedQueue} />
        </Match>
        <Match when={info().rotating}>
          <div class="empty">
            No rotation yet. Add routines to it in Plan.
            <div style={{ 'margin-top': '10px' }}>
              <Button size="sm" variant="tinted" onClick={() => nav('/plan')}>
                Set up in Plan
              </Button>
            </div>
          </div>
        </Match>
      </Switch>
      <Show when={left()}>
        {(l) => (
          <div class={'small dim wkleft' + (l().left > 0 ? '' : ' done')}>
            {l().left > 0 ? `${l().left} of ${l().of} left this week` : 'All done this week. Nice.'}
          </div>
        )}
      </Show>
      <Show when={apart().length > 1} fallback={<TodayRow info={info()} />}>
        <SplitRows sessions={apart()} />
      </Show>
      {/* The today row and the tab bar's Start both jump straight into the planned session whenever
        there is one, so the Start screen (a freestyle session, and your other routines) is only
        reachable on a day with nothing planned. This is that door, and it starts nothing on its own. */}
      <Show when={!active()}>
        <div style={{ display: 'flex', 'justify-content': 'center', 'margin-top': '4px' }}>
          <Button size="sm" variant="ghost" class="dim" icon="swap" onClick={() => startPickerSheet()}>
            Choose a different workout
          </Button>
        </div>
      </Show>
    </div>
  )
}
