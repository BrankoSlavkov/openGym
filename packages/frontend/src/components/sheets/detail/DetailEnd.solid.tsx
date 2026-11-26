/** @jsxImportSource @solidjs/web */
// The end of the detail sheet. The catalogue is community-edited (catalogue/README.md): a wrong
// muscle or a clumsy step is one tap from an issue that already names the exercise. Then what makes
// the exercise go away: Merge into… (#656, lib/exercise-merge.ts) moves its history and plans onto
// another and then deletes or hides it, so it sits here with Delete rather than between History and
// the settings (1.4.5 features pass). Delete stays the last row, red and on its own (P6). Both ask.
// migration-plan.md, B4.
import { createMemo, Show } from 'solid-js'
import type { AppState } from '../../../lib/domain-types.ts'
import { mergePreview } from '../../../lib/exercise-merge.ts'
import { isCustomEx } from '../../../lib/exercises.ts'
import Icon from '../../Icon.solid.tsx'
import { deleteCustomEx, mergeExerciseFlow } from '../shared/react-sheet-parts.ts'
import { type Ex, isMissing, ownEx } from '../shared/store.ts'

export default function DetailEnd(props: { ex: Ex; st: AppState; close: () => void }) {
  // Merge into… is offered for your own exercise, or a catalogue one with something logged or
  // planned to move.
  const canMerge = createMemo(() => {
    if (isMissing(props.ex)) return false
    if (isCustomEx(props.ex)) return true
    const p = mergePreview(props.st, props.ex.id, null)
    return p.workouts + p.routines > 0
  })
  const fixUrl = () =>
    'https://github.com/DuarteSantos8/openGym/issues/new?template=exercise.yml&exercise=' +
    encodeURIComponent(props.ex.id + ', ' + props.ex.n)
  return (
    <>
      <Show when={!isCustomEx(props.ex) && !isMissing(props.ex)}>
        <a class="small dim exfix-link" target="_blank" rel="noopener" href={fixUrl()}>
          <Icon name="pencil" /> Suggest a fix for this exercise
        </a>
      </Show>
      <Show when={canMerge()}>
        <div class="sect-b ex-del">
          <button type="button" class="lrow tap" onClick={() => mergeExerciseFlow(props.ex, props.close)}>
            <Icon name="merge" class="ex-del-i ex-merge-i" />
            <span class="lrow-m">
              <span class="lrow-t">Merge into…</span>
            </span>
          </button>
        </div>
      </Show>
      <Show when={ownEx(props.ex) ? props.ex : null}>
        {(own) => (
          <div class="sect-b ex-del">
            <button type="button" class="lrow tap danger" onClick={() => deleteCustomEx(own(), props.close)}>
              <Icon name="trash" class="ex-del-i" />
              <span class="lrow-m">
                <span class="lrow-t">Delete exercise</span>
              </span>
            </button>
          </div>
        )}
      </Show>
    </>
  )
}
