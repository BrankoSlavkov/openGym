/** @jsxImportSource @solidjs/web */
// One exercise of the Library (Solid, migration-plan.md C2). The row is not a button: its name is,
// stretched over the row (.tap-main), with Add to my plan a sibling above it (card dismiss pass), so
// neither tap can land on the other.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { bestWeightFor } from '../../lib/history.ts'
import { exerciseNameText, fmtNum } from '../../lib/format.ts'
import { exerciseNameClass, exerciseNameFor } from '../../lib/exercise-name.ts'
import { said } from '../../lib/a11y-name.ts'
import { isFav } from '../../lib/favourites.ts'
import type { Exercise } from '../../lib/domain-types.ts'
import Thumb from '../../components/Thumb.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import NotHereButton from '../../components/NotHereButton.solid.tsx'
import { addToRoutineSheet } from '../../components/sheets/AddToRoutineSheet.solid.tsx'
import { exerciseDetailSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import type { Library } from './create-library.solid.ts'

export default function LibraryRow(props: { ex: Exercise; lib: Library }) {
  const st = useStore.select((s) => s.S)
  const best = createMemo(() => bestWeightFor(st(), props.ex.id))
  // The name you gave it (S.exShownName, registered by the store before it changes).
  const renamed = useStore.select((s) => s.S.exShownName)
  const name = createMemo(() => {
    renamed()
    return { text: exerciseNameFor(props.ex), cls: exerciseNameClass(props.ex) }
  })
  return (
    <div class="item tap-host">
      <Thumb ex={props.ex} />
      <button
        type="button"
        class="grow item-open tap-main"
        aria-haspopup="dialog"
        onClick={() => exerciseDetailSheet(props.ex)}
      >
        <span class={`tt ${name().cls}`}>
          <Show when={isFav(st(), props.ex.id)}>
            <Icon name="starFill" class="fav-star" />
          </Show>
          {name().text}
        </span>
        <span class="ss capitalize">
          {(props.ex.tg && MUSCLE_NAME[props.ex.tg]) || props.ex.tg || props.ex.bp} · {props.ex.eq}
        </span>
      </button>
      <Show when={best() > 0}>
        <span class="tag acc">{fmtNum(best())}</span>
      </Show>
      {/* "Not at my gym" (#923): this machine off the active gym's list, with Undo. */}
      <Show when={!props.lib.showAll() && props.lib.profile()}>
        {(p) => <NotHereButton profile={p()} ex={props.ex} />}
      </Show>
      {/* a quiet trailing button (P7): the accent stays on the one action of the screen */}
      <button
        type="button"
        class="iconbtn lib-add"
        aria-label={`Add “${said(exerciseNameText(props.ex))}” to my plan`}
        title="Add to my plan"
        onClick={() => addToRoutineSheet(props.ex)}
      >
        <Icon name="plus" />
      </button>
    </div>
  )
}
