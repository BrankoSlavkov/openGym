import * as stylex from '@stylexjs/stylex'
import { styles } from './WorkoutThumb.styles.ts'
import type { MouseEventHandler } from 'react'
import { Thumb } from './Media.tsx'
import Icon from './Icon.tsx'
import { thumbName, thumbTitle, type MediaExercise } from './workout-pieces/workout-thumb-core.ts'

// The rules are workout-pieces/workout-thumb-core.ts, shared with WorkoutThumb.solid.tsx.
export { hasWorkoutMedia } from './workout-pieces/workout-thumb-core.ts'

// The small picture next to the exercise name when animations are set to Small (v1.3.11): the
// sets get the screen, and a tap brings the full animation back (the same gifSize switch as the
// animation's own Minimize, so it sticks like that one does).
// `dense`: the compact layout's smaller still, whose tap opens How to do it instead.
export default function WorkoutThumb({
  ex,
  onExpand,
  dense = false,
  sayAs,
}: {
  ex: MediaExercise
  onExpand: MouseEventHandler<HTMLButtonElement>
  dense?: boolean
  sayAs?: string
}) {
  return (
    <button
      type="button"
      className={'wthumb' + (dense ? ' dense' : '')}
      aria-label={thumbName(ex, dense, sayAs)}
      title={thumbTitle(dense)}
      onClick={onExpand}
    >
      <Thumb ex={ex} />
      {!dense && (
        <span className={'wthumb-x ' + stylex.props(styles.wthumbX).className} aria-hidden="true">
          <Icon name="expand" />
        </span>
      )}
    </button>
  )
}
