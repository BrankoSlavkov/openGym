/** @jsxImportSource @solidjs/web */
// One row of History (Solid, migration-plan.md C2): a workout, a noted day off, a recovery session or
// an activity.
import { Match, Switch } from 'solid-js'
import type { HistoryRow } from '../history-rows.ts'
import WorkoutRow from '../../components/sheets/WorkoutRow.solid.tsx'
import DayNoteRow from '../../components/sheets/DayNoteRow.solid.tsx'
import RecoveryRow from '../../components/RecoveryRow.solid.tsx'
import ActivityRow from '../../components/ActivityRow.solid.tsx'
import { workoutDetailSheet } from '../../components/sheets/solid-sheets-lazy.ts'

export default function HistoryRowView(props: { row: HistoryRow; first: boolean }) {
  const pick = <K extends 'w' | 'rec' | 'act' | 'note'>(k: K) => {
    const r = props.row
    return k in r ? (r as Extract<HistoryRow, Record<K, unknown>>)[k] : undefined
  }
  return (
    <Switch>
      <Match when={pick('w')}>
        {(w) => (
          <WorkoutRow w={w()} tour={props.first ? 'history-row' : undefined} onClick={() => workoutDetailSheet(w())} />
        )}
      </Match>
      <Match when={pick('rec')}>{(rec) => <RecoveryRow r={rec()} />}</Match>
      <Match when={pick('act')}>{(act) => <ActivityRow a={act()} />}</Match>
      <Match when={pick('note')}>{(note) => <DayNoteRow iso={props.row.d} note={note()} />}</Match>
    </Switch>
  )
}
