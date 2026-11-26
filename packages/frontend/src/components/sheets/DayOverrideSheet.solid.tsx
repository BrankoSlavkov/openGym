/** @jsxImportSource @solidjs/web */
/* ============================ day override / assign ============================ */
// One date: what the weekly plan has on it, and what to train instead (a routine, a coach week's
// session pinned here, rest, or back to the plan); a missed planned day can be logged, and the day's
// note, activities and recovery are here too. migration-plan.md, B2; was DayOverrideSheet.tsx. The
// activity and recovery rows and their log sheets are still React (F-prep), in islands.
import { createMemo, For, Show } from 'solid-js'
import type { Routine } from '../../lib/domain-types.ts'
import { fmtDate, todayISO } from '../../lib/format.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { tappable } from '../../solid/tappable.ts'
import { useStore } from '../../store/useStore.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import DayNoteBox from './day-override/DayNoteBox.solid.tsx'
import { dayOverrideView } from './day-override/day-override-model.ts'
import LogBox from './day-override/LogBox.solid.tsx'
import RoutineRow from './day-override/RoutineRow.solid.tsx'
import { dayNoteSheet } from './DayNoteSheet.solid.tsx'
import { logPastWorkoutSheet } from './LogPastWorkout.solid.tsx'
import { ActivityRow, activitySheet, RecoveryRow, recoverySheet } from './shared/react-sheet-parts.ts'
import { S, toast, update } from './shared/store.ts'

function DayOverride(props: { iso: string; close: () => void }) {
  const st = useStore.select((s) => s.S)
  const v = createMemo(() => dayOverrideView(st(), props.iso, todayISO()))
  const logIt = () => {
    props.close()
    logPastWorkoutSheet({ iso: props.iso, routineIds: v().effIds })
  }
  const set = (to: string) => {
    update((s) => {
      if (!to) delete s.dayPlan[props.iso]
      else s.dayPlan[props.iso] = to
    })
    props.close()
    toast(
      to === ''
        ? 'Back to weekly plan'
        : to === 'rest'
          ? `${fmtDate(props.iso)} set to rest`
          : `${S().routines.find((r) => r.id === to)?.name} planned for ${fmtDate(props.iso)}`,
    )
  }
  const closeThen = (open: () => void) => () => {
    props.close()
    open()
  }
  const row = (r: Routine) => (
    <RoutineRow r={r} iso={props.iso} pinnedOn={v().pinnedOn[r.id]} on={v().effIds.includes(r.id)} onPick={set} />
  )
  return (
    <>
      <h3>{fmtDate(props.iso, true)}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Weekly plan: {v().weeklyNames.length ? deriveSessionName(v().weeklyNames) : 'Rest'}
        <Show when={v().changed}>
          <span style={{ color: 'var(--orange-ink)' }}> · changed for this day</span>
        </Show>
        <br />
        Sick, missed a day or want a different session? Pick what to train instead.
      </div>
      <Show when={v().missed}>
        <div style={{ 'margin-bottom': '14px' }}>
          <Button variant="primary" icon="checkCircle" onClick={logIt}>
            Log this workout
          </Button>
        </div>
      </Show>
      <Show when={v().canNote}>
        <DayNoteBox note={v().note} onOpen={() => dayNoteSheet(props.iso)} />
      </Show>
      {/* Activities on this day (lib/activities.ts): a run, a match. Logged by hand here too. */}
      <Show when={v().acts.length > 0 || v().loggable}>
        <LogBox
          kind="act"
          icon="figureRun"
          title="Log an activity"
          sub="A run, a ride, a match"
          loggable={v().loggable}
          onLog={closeThen(() => activitySheet({ day: props.iso }))}
        >
          <For each={v().acts}>{(a) => <ReactIsland component={ActivityRow} props={{ a, showDate: false }} />}</For>
        </LogBox>
      </Show>
      {/* Recovery sessions on this day (lib/recovery-sessions.ts), and a way to log one on a past day or today. */}
      <Show when={v().recs.length > 0 || v().loggable}>
        <LogBox
          kind="rec"
          icon="sparkles"
          title="Log recovery"
          sub="Sauna, ice bath, massage, mobility"
          loggable={v().loggable}
          onLog={closeThen(() => recoverySheet({ day: props.iso }))}
        >
          <For each={v().recs}>{(r) => <ReactIsland component={RecoveryRow} props={{ r, showDate: false }} />}</For>
        </LogBox>
      </Show>
      <Show when={v().coach.length > 0}>
        <h4 class="sec" style={{ 'margin-top': '0' }}>
          {v().ownLoop ? 'Your loop' : 'Coach week'}
        </h4>
        <div class="list" style={{ 'margin-bottom': '8px' }}>
          <For each={v().coach}>{row}</For>
        </div>
      </Show>
      <div class="list">
        <For each={v().plain}>{row}</For>
        <div class="item" {...tappable(() => set('rest'))}>
          <span class="lrow-i" style={{ background: 'var(--surface-3)' }}>
            <Icon name="moon" />
          </span>
          <div class="grow">
            <div class="tt">Rest / skip this day</div>
          </div>
          <Show when={v().effIds.length === 0}>
            <Icon name="check" class="accent" />
          </Show>
        </div>
        <Show when={v().hasOvr}>
          <div class="item" {...tappable(() => set(''))}>
            <span class="lrow-i" style={{ background: 'var(--surface-3)' }}>
              <Icon name="reset" />
            </span>
            <div class="grow">
              <div class="tt">Back to weekly plan</div>
            </div>
          </div>
        </Show>
      </div>
    </>
  )
}

export const dayOverrideSheet = (iso: string) => openSolidSheet((close) => <DayOverride iso={iso} close={close} />)
