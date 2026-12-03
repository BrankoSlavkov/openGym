// A set's own form video (lib/set-videos.ts): what the React (SetVideo.tsx) and Solid
// (set-video/*.solid.tsx) filming sheet, player and lists do with it, framework-free
// (migration-plan.md, E1).
import { useStore, type StoreState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { setLabel } from '../../lib/history.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { attachSetVideo, filmsLocally, WORKOUT_SET_VIDEOS_MAX } from '../../lib/set-videos.ts'
import type { AppState, MediaRef, Workout } from '../../lib/domain-types.ts'
import type { AttachResult, FormVideo, SetPlace, WorkoutSetVideo } from '../../lib/set-videos.ts'

const toast = (m: string) => useUI.getState().toast(m)

// iOS plays a video inline and unasked only when it is muted from the start, and a framework writes
// `muted` too late for that check (see CustomMedia.tsx), so the attribute goes on by hand.
export const mute = (el: HTMLVideoElement | null | undefined) => {
  if (!el) return
  el.muted = true
  el.defaultMuted = true
  el.setAttribute('muted', '')
}

/** A video element as iOS has it: its own full-screen player instead of the Fullscreen API. */
type IOSVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void }

/** Full screen on a tap; iOS has no Fullscreen API on a video element, only its own player. */
export function fullScreen(v: IOSVideo | null | undefined) {
  if (!v) return
  if (typeof v.requestFullscreen === 'function') v.requestFullscreen().catch(() => {})
  else if (typeof v.webkitEnterFullscreen === 'function') v.webkitEnterFullscreen()
}

// The stage takes the video's own shape (a phone films upright), between square-ish and 9:16, so
// it neither letterboxes an upright clip nor towers over the set rows for a landscape one.
export const stageRatio = (m: MediaRef | null | undefined) => {
  const r = m && m.width > 0 && m.height > 0 ? m.width / m.height : 3 / 4
  return Math.min(16 / 9, Math.max(9 / 16, r))
}

export const SPEEDS = [0.5, 1] as const
export const speedText = (r: number) => (r === 0.5 ? '0.5×' : '1×')

type UrlStatus = string
/** The line over a player that has no video to play yet, or null. */
export function playerMessage(elsewhere: boolean, hasUrl: boolean, status: UrlStatus): string | null {
  if (hasUrl) return null
  const missing = status !== 'loading'
  if (elsewhere && missing) return 'On the phone that filmed it'
  if (status === 'loading') return 'Loading…'
  if (status === 'offline') return 'You’re offline. Try again once you’re back online.'
  return missing ? 'This video isn’t on this device' : null
}

/** The same line under one side of Compare, which has no retry. */
export const compareMessage = (elsewhere: boolean, status: UrlStatus) =>
  elsewhere ? 'On the phone that filmed it' : status === 'loading' ? 'Loading…' : 'This video isn’t on this device'

/** "Set 2 · 100 kg × 5" for a saved video. */
export const itemLabel = (it: FormVideo, exId: string | undefined, st: AppState) =>
  setLabel(exId, it.row ?? {}, it.w?.entries?.[it.entry]?.target, speedUnitOf(st))

/** A workout's set video (workoutSetVideos) as one of "Your form videos", or null when its set is gone. */
export function savedItem(w: Workout, v: WorkoutSetVideo): FormVideo | null {
  const row = w?.entries?.[v.entry]?.sets?.[v.set]
  if (!row) return null
  return {
    key: v.entry + ':' + v.set,
    wid: w.id ?? null,
    w,
    d: w.d || '',
    start: w.start || 0,
    entry: v.entry,
    set: v.set,
    row,
    m: v.m,
  }
}

/**
 * Puts a picked file on set `at` of the session in progress, saying how it went. A photo is
 * refused: a set gets a video. Returns true when the sheet should close.
 */
export function attachPicked(
  at: SetPlace,
  got: MediaRef,
  user: StoreState['user'],
  config: StoreState['config'],
): boolean {
  if (got.kind !== 'video') {
    toast('That’s a photo. Pick a video for a set.')
    return false
  }
  let res: AttachResult | undefined
  useStore.getState().update((s) => {
    res = attachSetVideo(s, at, got, { local: filmsLocally(s, user, config) })
  })
  if (res === 'added' || res === 'replaced') {
    toast('Video saved with this set')
    return true
  }
  if (res === 'full') {
    toast(`Up to ${WORKOUT_SET_VIDEOS_MAX} set videos per workout.`)
    return false
  }
  toast('That set is gone.')
  return true
}

/** "Keep videos on this phone only". */
export const setFilmLocal = (v: boolean) =>
  useStore.getState().update((s) => {
    if (v) s.formVideoLocal = true
    else delete s.formVideoLocal
  })
