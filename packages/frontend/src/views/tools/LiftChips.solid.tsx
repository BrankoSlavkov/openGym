/** @jsxImportSource @solidjs/web */
// The lift chips on top of the % and RPE cards (Tools), with Other to pick any lift.
import { For } from 'solid-js'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import Icon from '../../components/Icon.solid.tsx'
import type { LiftOption } from './tools-model.ts'

export default function LiftChips(props: {
  lifts: LiftOption[]
  value: string | null
  onPick: (id: string) => void
  onOther: () => void
}) {
  return (
    <div class="chips tools-chips">
      <For each={props.lifts}>
        {(l) => (
          <button
            type="button"
            class={['chip nocap', { on: props.value === l.id }]}
            aria-pressed={props.value === l.id ? 'true' : 'false'}
            onClick={() => props.onPick(l.id)}
          >
            <span class={exerciseNameClass(exOr(l.id))}>{exerciseNameFor(exOr(l.id))}</span>
          </button>
        )}
      </For>
      <button type="button" class="chip add" onClick={() => props.onOther()}>
        <Icon name="magnifier" />
        Other
      </button>
    </div>
  )
}
