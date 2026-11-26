/** @jsxImportSource @solidjs/web */
// The search row of the exercise lists in Solid (the Library, the muscle explorer; migration-plan.md,
// C2): the field, a live count at its end while a search or filter narrows the list (idea and first
// version: GitLab !31; #338), the × while there is text, and the list-or-cards button beside it.
import { Show } from 'solid-js'
import { exCount, fmtNum } from '../../lib/format.ts'
import Icon from '../Icon.solid.tsx'
import ExerciseViewToggle from '../ExerciseViewToggle.solid.tsx'

export default function ExerciseSearch(props: {
  query: string
  /** A new query: typed, or '' from the ×. */
  onQuery: (q: string) => void
  /** Whether a search or a filter narrows the list: the count shows then. */
  narrowed: boolean
  count: number
  tour?: string
}) {
  return (
    <div class="search-row" data-tour={props.tour} style={{ 'margin-bottom': '10px' }}>
      <div class={['search', { 'has-count': props.narrowed, 'has-clear': !!props.query }]}>
        <svg viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          class="input"
          placeholder="Search…"
          value={props.query}
          onInput={(e) => props.onQuery(e.currentTarget.value)}
        />
        <Show when={props.narrowed}>
          <span class="search-count" role="status" aria-label={exCount(props.count)}>
            {fmtNum(props.count)}
          </span>
        </Show>
        <Show when={props.query}>
          <button class="clear" onClick={() => props.onQuery('')} aria-label="Clear">
            <Icon name="xmark" />
          </button>
        </Show>
      </div>
      <ExerciseViewToggle />
    </div>
  )
}
