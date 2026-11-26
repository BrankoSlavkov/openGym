import type { AppState, Workout } from '../../lib/domain-types.ts'
import { todayISO } from '../../lib/format.ts'
import { workoutMediaOf } from '../../lib/media-refs.ts'
import { dayPhotosOf, type ProgressPhoto } from '../../lib/day-photos.ts'

/** Today's own logged workout, the latest one if there is more than one — where "Add photo"
 *  attaches to, same as opening that workout and using WorkoutMedia.tsx there directly. */
export function todaysWorkout(S: Pick<AppState, 'workouts'>): Workout | null {
  const today = (S.workouts || []).filter((w) => w.d === todayISO())
  if (!today.length) return null
  return today.reduce((a, b) => ((b.start || 0) > (a.start || 0) ? b : a))
}

/**
 * Every still photo (no video — the comparison wants two stills, not two clips) across every
 * logged workout, newest first. Each entry carries the date and the workout it came from, so the
 * grid and the comparator can both say when a photo was taken without re-deriving it.
 */
/** One progress photo in the gallery: where it sits (lib/day-photos ProgressPhoto), a key of its
 *  own, and its workout's start for the order within a day (0 for one filed under the day). */
export type ProgressPhotoEntry = ProgressPhoto & { key: string; start: number }

export function progressPhotosOf(S: Pick<AppState, 'workouts' | 'dayPhotos'> | null | undefined): ProgressPhotoEntry[] {
  const out: ProgressPhotoEntry[] = []
  for (const w of (S && S.workouts) || []) {
    for (const m of workoutMediaOf(w)) {
      if (m.kind === 'video') continue
      // `key`: the same file can sit on two workouts (one hash), and each is its own photo here.
      out.push({ key: (w.id || w.start || w.d) + ':' + m.hash, d: w.d ?? '', start: w.start || 0, w, m })
    }
  }
  // And the ones filed under a day (#557), after a day's workout photos.
  for (const p of dayPhotosOf(S)) out.push({ key: 'day:' + p.hash, d: p.d, start: 0, w: null, day: true, m: p.m })
  out.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.start - a.start))
  return out
}

/** Runs an already-sorted progressPhotosOf() list into { d, items }[] groups of the same date. */
export function groupByDate<T extends { d: string }>(photos: readonly T[]): { d: string; items: T[] }[] {
  const out: { d: string; items: T[] }[] = []
  for (const p of photos) {
    const last = out[out.length - 1]
    if (last && last.d === p.d) last.items.push(p)
    else out.push({ d: p.d, items: [p] })
  }
  return out
}

/** Whole days between two ISO dates, always ≥ 0 regardless of which comes first. */
export function daysBetween(a: string, b: string) {
  const ms = new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()
  return Math.abs(Math.round(ms / 86400000))
}
