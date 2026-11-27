// The sentence a workout's Delete adds when its photos and videos go with it: every file the
// record lists, shown or not. Empty when it has none. (Was in WorkoutDetailSheet.tsx; B5.)
import { workoutSetVideos } from '../../../lib/set-videos.ts'
import { workoutMediaOf } from '../../../lib/media-refs.ts'
import type { Workout } from '../../../lib/domain-types.ts'

export function mediaGoesToo(rec: Workout | null | undefined) {
  // Its sets' form videos too (lib/set-videos.ts): they go with their sets.
  const n = workoutMediaOf(rec, Infinity).length + workoutSetVideos(rec).length
  return n
    ? ' ' + (n === 1 ? 'Its photo or video is deleted with it.' : `Its ${n} photos or videos are deleted with it.`)
    : ''
}
