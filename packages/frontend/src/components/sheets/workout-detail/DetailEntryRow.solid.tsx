/** @jsxImportSource @solidjs/web */
// One exercise of a past workout. The row is not a button (card dismiss pass): the text opens the
// history, stretched over the row (.tap-main), and the picture is its own button above it for the
// exercise's details. migration-plan.md, B5; was inside WorkoutDetailSheet.tsx.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { EXIDX } from '../../../lib/exercises.ts'
import { exerciseNameText, fmtDur } from '../../../lib/format.ts'
import { exerciseNameClass } from '../../../lib/exercise-name.ts'
import { nameIn } from '../../../lib/a11y-name.ts'
import type { Workout, WorkoutEntry } from '../../../lib/domain-types.ts'
import { sx } from '../../../solid/sx.ts'
import { styles } from '../../../sheets.styles.ts'
import Icon from '../../Icon.solid.tsx'
import Thumb from '../../Thumb.solid.tsx'
import { exerciseDetailSheet } from '../ExerciseDetailSheet.solid.tsx'
import { exerciseHistorySheet } from '../ExerciseHistorySheet.solid.tsx'
import DetailSets from './DetailSets.solid.tsx'
import { entryName, setNotesOf } from './detail-model.ts'

const small = { 'font-size': 'var(--fs-caption)', 'margin-inline-end': '4px', 'vertical-align': '-1px' }

export default function DetailEntryRow(props: { w: Workout; e: WorkoutEntry; took: number }) {
  // Names follow the shown-name setting (S.exShownName), as the React sheet's re-render did.
  const shown = useStore.select((s) => s.S.exShownName)
  const ex = () => (props.e.id ? EXIDX[props.e.id] : undefined)
  const name = createMemo(() => {
    shown()
    return entryName(props.e)
  })
  return (
    <div class="row wd-ex tap-host" style={{ 'align-items': 'flex-start' }}>
      <Show when={ex()}>
        {(x) => (
          <button
            type="button"
            {...sx('wd-thumb', styles.wdThumb)}
            aria-label={nameIn(exerciseNameText(x()), 'Details')}
            aria-haspopup="dialog"
            onClick={() => exerciseDetailSheet(x())}
          >
            <Thumb ex={x()} />
          </button>
        )}
      </Show>
      <button
        type="button"
        class="grow item-open tap-main"
        aria-haspopup="dialog"
        onClick={() => exerciseHistorySheet(props.e.id ?? '')}
      >
        <span class={`tt ${exerciseNameClass(ex())}`} style={{ 'font-weight': 600 }}>
          {name()}{' '}
          <Show when={props.w.prs && props.e.id != null && props.w.prs.includes(props.e.id)}>
            <span class="pr">
              <Icon name="trophy" />
              PR
            </span>
          </Show>
        </span>
        <DetailSets w={props.w} e={props.e} />
        <Show when={props.took > 0}>
          <span class="small dim" style={{ 'margin-top': '3px' }}>
            <Icon name="timer" style={small} />
            {fmtDur(Math.max(props.took, 60000))}
          </span>
        </Show>
        <Show when={props.e.note}>
          <span class="small dim" style={{ 'margin-top': '3px' }}>
            <Show when={props.e.notePin}>
              <Icon name="pin" style={{ ...small, color: 'var(--gold-ink)' }} />
            </Show>
            {props.e.note}
          </span>
        </Show>
        {/* Each set's own note (lib/set-notes.ts), under the sets: "Set 2: grip slipped". */}
        <For each={setNotesOf(props.e)}>
          {(n) => (
            <span class="small dim setnote-hist">
              <Icon name="note" />
              {n.label}: {n.note}
            </span>
          )}
        </For>
      </button>
      <Icon name="chevronRight" class="chev" style={{ 'align-self': 'center' }} />
    </div>
  )
}
