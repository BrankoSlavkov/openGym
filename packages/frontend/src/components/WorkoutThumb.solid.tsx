/** @jsxImportSource @solidjs/web */
// The small picture next to the exercise name when animations are set to Small, in Solid
// (migration-plan.md, E1; the React one, WorkoutThumb.tsx, stays for the React workout until E3).
// A tap brings the full animation back; `dense`, the compact layout's smaller still, opens How to
// do it instead.
import { Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.solid.tsx'
import Thumb from './Thumb.solid.tsx'
import { styles } from './WorkoutThumb.styles.ts'
import { thumbName, thumbTitle, type MediaExercise } from './workout-pieces/workout-thumb-core.ts'

export { hasWorkoutMedia } from './workout-pieces/workout-thumb-core.ts'

export default function WorkoutThumb(props: {
  ex: MediaExercise
  onExpand: (e: MouseEvent) => void
  dense?: boolean
  sayAs?: string
}) {
  return (
    <button
      type="button"
      class={['wthumb', { dense: !!props.dense }]}
      aria-label={thumbName(props.ex, !!props.dense, props.sayAs)}
      title={thumbTitle(!!props.dense)}
      onClick={(e) => props.onExpand(e)}
    >
      <Thumb ex={props.ex} />
      <Show when={!props.dense}>
        <span {...sx('wthumb-x', styles.wthumbX)} aria-hidden="true">
          <Icon name="expand" />
        </span>
      </Show>
    </button>
  )
}
