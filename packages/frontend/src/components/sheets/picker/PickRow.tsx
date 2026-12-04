/** @jsxImportSource @solidjs/web */
// One exercise of the picker (Solid, migration-plan.md B6). The name opens the config sheet,
// stretched over the row; the quick add is its sibling (card dismiss pass).
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { MUSCLE_NAME } from '../../../lib/muscles.ts'
import { exerciseNameClass, exerciseNameFor } from '../../../lib/exercise-name.ts'
import { isFav } from '../../../lib/favourites.ts'
import type { Exercise } from '../../../lib/domain-types.ts'
import Thumb from '../../Thumb.solid.tsx'
import Icon from '../../Icon.solid.tsx'
import NotHereButton from '../../NotHereButton.solid.tsx'
import type { Picker } from './create-picker.solid.ts'

/** What every row of one picker shares. */
export interface RowKit {
  p: Picker
  onPick: (ex: Exercise, quick?: boolean) => void
  quickIcon: string
  quickLabel: (ex: Exercise) => string
}

export default function PickRow(props: { ex: Exercise; kit: RowKit }) {
  const p = props.kit.p
  // The name you gave it (S.exShownName, registered by the store before it changes).
  const renamed = useStore.select((s) => s.S.exShownName)
  const name = createMemo(() => {
    renamed()
    return { text: exerciseNameFor(props.ex), cls: exerciseNameClass(props.ex) }
  })
  return (
    <div class="item tap-host">
      <Thumb ex={props.ex} />
      <button type="button" class="grow item-open tap-main" onClick={() => props.kit.onPick(props.ex)}>
        <span class={`tt ${name().cls}`}>
          <Show when={isFav(p.st(), props.ex.id)}>
            <Icon name="starFill" class="fav-star" />
          </Show>
          {name().text}
        </span>
        <span class="ss capitalize">
          {(props.ex.tg && MUSCLE_NAME[props.ex.tg]) || props.ex.tg || props.ex.bp} · {props.ex.eq}
        </span>
      </button>
      {/* Accent tag = already in a routine/log ("Chosen"); the yellow star by the name = favourite. */}
      <Show when={p.usage()[props.ex.id]}>
        <span class="tag acc">
          <Icon name="starFill" />
        </span>
      </Show>
      {/* "Not at my gym" (#923): takes this machine out of the gym the list is filtered for. */}
      <Show when={!p.showAll() && p.profile()}>{(pr) => <NotHereButton profile={pr()} ex={props.ex} />}</Show>
      {/* The + (or swap) commits with the default config right away; the row opens the config sheet. */}
      <button
        type="button"
        class="iconbtn chev"
        aria-label={props.kit.quickLabel(props.ex)}
        style={{ padding: '8px', margin: '-8px' }}
        onClick={() => props.kit.onPick(props.ex, true)}
      >
        <Icon name={props.kit.quickIcon} />
      </button>
    </div>
  )
}
