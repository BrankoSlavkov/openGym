/** @jsxImportSource @solidjs/web */
// An exercise kept per gym (#988) can show one gym or brand at a time, or all of them: the chips
// above the history's curve. migration-plan.md, B4.
import { For } from 'solid-js'
import Icon from '../../Icon.solid.tsx'

export default function PlaceChips(props: {
  places: { key: string; label: string }[]
  value: string
  onPick: (key: string) => void
}) {
  return (
    <div class="chips" style={{ 'margin-bottom': '8px' }}>
      <button
        type="button"
        class={'chip nocap' + (!props.value ? ' on' : '')}
        aria-pressed={!props.value ? 'true' : 'false'}
        onClick={() => props.onPick('')}
      >
        All gyms
      </button>
      <For each={props.places}>
        {(p) => (
          <button
            type="button"
            class={'chip nocap' + (props.value === p.key ? ' on' : '')}
            aria-pressed={props.value === p.key ? 'true' : 'false'}
            onClick={() => props.onPick(p.key)}
          >
            <Icon name="mapPin" />
            {p.label || 'My gym'}
          </button>
        )}
      </For>
    </div>
  )
}
