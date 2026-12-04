// An exercise's tempo tag, one tap from its guide (#572).
import { Show } from 'solid-js'
import Icon from './Icon.tsx'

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
