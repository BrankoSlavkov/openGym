// The photos and videos of a logged workout (a progress photo, a form-check clip), on the finish
// screen and in the workout's detail sheet: what the Solid section and viewer
// (workout-media/*.solid.tsx; migration-plan.md, E1) do, framework-free.
//
// The same machinery as a custom exercise's picture, on purpose: a pick runs through the same
// ingest and lands in the same local store as pending (createMediaPicker), the list is written to
// the saved workout through lib/workout-media.ts (stamped, so the sync keeps the version edited
// last), the same sync uploads it and counts it as owed until the server has it, and thumbnails
// and the viewer show from the local store exactly as CustomMedia does: posters only in the grid,
// a main file only once it is opened (or made local by the sync), nothing ever loaded from a server
// URL. They are the owner's own: no Coach payload, MCP tool, plan file or "Copy as text" reads
// `media`; only the zip backup carries the files.
import { useStore, type StoreState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { workoutMediaOf, WORKOUT_MEDIA_MAX } from '../../lib/media-refs.ts'
import { addWorkoutMedia, removeWorkoutMedia, type AddMediaResult } from '../../lib/workout-media.ts'
import { sameWorkout } from '../../lib/workout-date.ts'
import { syncMedia } from '../../lib/media-sync.ts'
import type { MediaRef, Workout } from '../../lib/domain-types.ts'

const toast = (m: string) => useUI.getState().toast(m)

/** The saved record `w` stands for, as the store holds it now (another device may have written it). */
export const recordOf = (workouts: readonly (Workout | null | undefined)[] | null | undefined, w: Workout) =>
  (workouts || []).find((x) => x && sameWorkout(x, w)) || null

/**
 * Whether a workout may be offered an Add at all, beside the picker's own reasons: signed in, the
 * server has to say it keeps a workout's files (`media.workouts` in /api/config); one from before
 * this feature stores an exercise's picture but its GC would sweep a file only a workout names. A
 * config not known yet (an offline start) is not that answer, and a guest or a phone in local mode
 * keeps its files on the device either way.
 */
export const serverTakesWorkoutMedia = (user: StoreState['user'], config: StoreState['config']) =>
  !user || !config || !config.media || !!config.media.workouts

export const fullText = `Up to ${WORKOUT_MEDIA_MAX} photos or videos per workout.`

/** Adds picked files to the saved workout `w`, one by one through `pick` (the ingest). */
export async function addPickedFiles(
  picked: File[],
  w: Workout,
  pick: (file: Blob) => Promise<MediaRef | null>,
): Promise<void> {
  // Only as many as still fit go through the ingest: a batch of twelve on a phone would otherwise
  // re-encode (and store as pending) six files nothing will ever name.
  const now = recordOf(useStore.getState().S.workouts, w)
  const files = picked.slice(0, Math.max(0, WORKOUT_MEDIA_MAX - workoutMediaOf(now).length))
  let added = 0
  let full = files.length < picked.length
  for (const file of files) {
    const got = await pick(file)
    if (!got) continue
    let res: AddMediaResult | undefined
    useStore.getState().update((s) => {
      res = addWorkoutMedia(s, w, got)
    })
    if (res === 'added') added++
    else if (res === 'full') {
      full = true
      break
    } else if (res === 'gone') {
      toast('Workout deleted')
      full = false
      break
    }
  }
  if (full) toast(fullText)
  // Straight up, like an exercise's picture on save: the state push waits for its debounce.
  if (added) void syncMedia({ force: true })
}

/** Takes one off the saved workout; true when it was there. */
export function removePicked(w: Workout, hash: string): boolean {
  let removed = false
  useStore.getState().update((s) => {
    removed = removeWorkoutMedia(s, w, hash)
  })
  return removed
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select, textarea, video[controls], [tabindex]:not([tabindex="-1"])'

/**
 * The viewer's keys. Tab stays inside it (it covers the whole screen, and the page behind is not
 * there to reach); left and right step through the list, mirrored where the language reads right
 * to left, as the arrows on screen are. A video's own controls keep the arrows while focused.
 */
export function viewerKey(
  e: KeyboardEvent,
  box: HTMLElement | undefined,
  count: number,
  asking: boolean,
  go: (d: number) => void,
) {
  if (e.key === 'Tab') {
    const items = [...(box?.querySelectorAll<HTMLElement>(FOCUSABLE) || [])]
    const first = items[0]
    const last = items.at(-1)
    if (!first || !last) return
    const inside = !!box?.contains(document.activeElement)
    if (e.shiftKey && (!inside || document.activeElement === first || document.activeElement === box)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
      e.preventDefault()
      first.focus()
    }
    return
  }
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || count < 2 || asking) return
  const tag = e.target instanceof Element ? e.target.tagName : ''
  if (tag === 'VIDEO' || tag === 'INPUT') return
  const rtl = document.documentElement.dir === 'rtl'
  e.preventDefault()
  go((e.key === 'ArrowRight') !== rtl ? 1 : -1)
}
