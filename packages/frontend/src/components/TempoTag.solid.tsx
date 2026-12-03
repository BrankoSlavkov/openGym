/** @jsxImportSource @solidjs/web */
// The tag on an exercise in a workout: the tempo, one tap from its guide (#572). In Solid
// (migration-plan.md, E1; the React TempoTag in Tempo.tsx stays for the React workout until E3).
import { Show } from 'solid-js'
import Icon from './Icon.solid.tsx'

export default function TempoTag(props: { tempo: string | null | undefined; onClick: () => void }) {
  return (
    <Show when={props.tempo}>
      {(tempo) => (
        <button
          type="button"
          class="tag acc nocap tempo-tag"
          onClick={() => props.onClick()}
          aria-label={`Tempo ${tempo()}, start the guide`}
        >
          <Icon name="stopwatch" />
          {`Tempo ${tempo()}`}
        </button>
      )}
    </Show>
  )
}
