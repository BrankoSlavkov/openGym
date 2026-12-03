// What the workout's small picture needs to know, for the React (WorkoutThumb.tsx) and Solid
// (WorkoutThumb.solid.tsx) thumbs alike (migration-plan.md, E1).
import { isCustomEx } from '../../lib/exercises.ts'
import { mediaOf, cleanUrl } from '../../lib/media-refs.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { exerciseNameText } from '../../lib/format.ts'

export type MediaExercise = {
  id?: string
  custom?: boolean
  url?: string
  gif?: string
  img?: string
  media?: unknown
}

// Whether an exercise has anything for the workout's media slot to show: the dataset's animation
// for a built-in, its own photo, video or link for a custom one (CustomMedia.tsx).
export const hasWorkoutMedia = (ex: MediaExercise | null | undefined) =>
  !!ex && (isCustomEx(ex) ? !!(mediaOf(ex) || cleanUrl(ex.url)) : !!ex.gif)

/** The thumb's title: the compact layout's opens How to do it, the others expand the animation. */
export const thumbTitle = (dense: boolean) => (dense ? 'How to do it' : 'Expand')

/** Its accessible name: the list views show one per exercise, so the name says whose it is (P4). */
export const thumbName = (ex: MediaExercise, dense: boolean, sayAs?: string) =>
  nameIn(sayAs || exerciseNameText(ex), thumbTitle(dense))
