/** @jsxImportSource @solidjs/web */
// The custom exercise form's muscle rows (Solid, migration-plan.md B6): primary and additional
// muscle groups once a body part is picked, and the cardio note.
import { createMemo, Show } from 'solid-js'
import { MUSCLES, MUSCLE_NAME, inMuscleOrder } from '../../../lib/muscles.ts'
import Icon from '../../Icon.solid.tsx'
import { MultiSelectRow } from '../../ui.solid.ts'

export default function CustomExMuscles(props: {
  bp: string
  primaries: string[]
  secondaries: string[]
  onPrimary: (m: string) => void
  onSecondary: (m: string) => void
}) {
  // The map's muscles, plus the whole shoulder while an older exercise still names it.
  const chipMuscles = createMemo(() =>
    [...props.primaries, ...props.secondaries].includes('deltoids') ? inMuscleOrder([...MUSCLES, 'deltoids']) : MUSCLES,
  )
  const option = (m: string) => ({ value: m, label: MUSCLE_NAME[m] ?? m })
  return (
    <>
      <Show when={props.bp}>
        <Show when={props.bp !== 'cardio'}>
          <MultiSelectRow
            title="Primary muscle groups"
            sheetTitle="Primary muscle groups"
            values={props.primaries}
            options={chipMuscles().map(option)}
            onToggle={(m) => props.onPrimary(m)}
            noneLabel="No explicit muscle group"
            doneLabel="Done"
          />
        </Show>
        <MultiSelectRow
          title="Additional muscle groups"
          sheetTitle="Additional muscle groups"
          values={props.secondaries}
          options={chipMuscles()
            .filter((m) => !props.primaries.includes(m))
            .map(option)}
          onToggle={(m) => props.onSecondary(m)}
          noneLabel="No explicit muscle group"
          doneLabel="Done"
        />
      </Show>
      <Show when={props.bp === 'cardio'}>
        <div class="small dim row" style={{ 'margin-bottom': '10px', gap: '5px' }}>
          <Icon name="figureRun" style={{ 'font-size': 'var(--fs-footnote)' }} />
          Cardio exercises log time + speed instead of weight × reps.
        </div>
      </Show>
    </>
  )
}
