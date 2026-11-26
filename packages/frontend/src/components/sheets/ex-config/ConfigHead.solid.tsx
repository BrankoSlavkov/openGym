/** @jsxImportSource @solidjs/web */
// The top of the exercise config sheet: the name (and its star), the picture, the tags, the
// description and the mode (migration-plan.md, B7). The same tags the detail sheet shows,
// secondaries included: choosing what goes into a plan is exactly when "what else does this hit"
// matters.
import { createMemo, Show } from 'solid-js'
import { descFor } from '../../../lib/exercise-details.ts'
import { exerciseNameFor, exerciseNameClass } from '../../../lib/exercise-name.ts'
import type { ExerciseMode } from '../../../lib/domain-types.ts'
import { createExerciseDetails } from '../../../primitives/create-exercise-details.ts'
import Media from '../../Media.solid.tsx'
import Segmented from '../../ui/Segmented.solid.tsx'
import DetailTags from '../detail/DetailTags.solid.tsx'
import FavButton from '../detail/FavButton.solid.tsx'
import { isMissing } from '../shared/store.ts'
import type { ExConfigModel } from './create-ex-config.solid.ts'

export default function ConfigHead(props: { m: ExConfigModel }) {
  const ex = props.m.ex
  // The description arrives in its own chunk.
  const details = createExerciseDetails()
  const desc = createMemo(() => (details(), descFor(ex)))
  const modes: { value: ExerciseMode; label: string }[] = [
    ...(props.m.cardioEx ? [{ value: 'cardio' as const, label: 'Cardio' }] : []),
    { value: 'reps', label: 'Reps' },
    { value: 'time', label: 'Time' },
    { value: 'distance', label: 'Distance' },
  ]
  return (
    <>
      <Show when={!isMissing(ex)} fallback={<h3 class={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>}>
        <div class="row between" style={{ gap: '8px', 'align-items': 'flex-start' }}>
          <h3 class={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>
          <FavButton id={ex.id} />
        </div>
      </Show>
      <Media ex={ex} notes={props.m.c().note} />
      <DetailTags ex={ex} margin="10px 0 14px" />
      <Show when={desc()}>
        <div class="exnote">{desc()}</div>
      </Show>
      <div style={{ 'margin-bottom': '14px' }}>
        <Segmented
          class="seg-range"
          value={props.m.mode()}
          onChange={(v: ExerciseMode) => props.m.setMode(v)}
          options={modes}
        />
      </div>
    </>
  )
}
