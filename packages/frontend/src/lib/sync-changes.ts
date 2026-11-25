/* How much of this device's copy the server has not seen yet.
 *
 * Signing out and disconnecting refuse to wipe a copy that still owes the server something, and
 * say how much ("3 changes are not on your server"). The store keeps a small fingerprint of the
 * last copy this device and the server agreed on — one hash per workout, weigh-in, routine and
 * custom exercise, one for everything else (settings, the week plan, working weights, notes) —
 * and counts what differs from it. It is a count of things touched, not a diff: two edits to the
 * same workout are one change, and a changed setting and a changed plan are one change together.
 */

import type { AppState, Workout } from './domain-types.ts'

type HashList = Record<string, string>
type Fingerprint = { w: HashList; b: HashList; r: HashList; c: HashList; s: string }
const LIST_KEYS = ['w', 'b', 'r', 'c'] as const

function hashList<T>(items: readonly T[] | undefined, keyOf: (item: T) => string | null | undefined): HashList {
  const result: HashList = {}
  const list: readonly T[] = Array.isArray(items) ? items : []
  for (const item of list) {
    const id = keyOf(item)
    if (id != null) result[id] = hash(item)
  }
  return result
}

const asMap = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {}

// FNV-1a over the JSON text: cheap, stable across runs, and plenty to tell an entry that is the
// same from one that was edited.
function hash(v: unknown) {
  const s = JSON.stringify(v) ?? ''
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

const workoutKey = (w?: Workout | null | undefined) => (w?.id != null ? w.id : `${w?.d}|${w?.start}`)
// Not content: the stamps and revision say when. The running workout never syncs.
const NOT_CONTENT = new Set(['_ts', '_rev', 'active', 'deleted', 'edited', 'workouts', 'bodyweight', 'routines', 'customEx'])

/** A fingerprint of `S`: per-entry hashes of the counted lists, one hash (`s`) for the rest. */
export function syncFingerprint(S?: AppState | null | undefined): Fingerprint {
  const rest: Record<string, unknown> = {}
  for (const f of Object.keys(S || {}).sort())
    if (!NOT_CONTENT.has(f)) rest[f] = S?.[f]
  return {
    w: hashList(S?.workouts, workoutKey),
    b: hashList(S?.bodyweight, (entry) => entry?.d),
    r: hashList(S?.routines, (entry) => entry?.id),
    c: hashList(S?.customEx, (entry) => entry?.id),
    s: hash(rest),
  }
}

/**
 * How many entries of `S` were added, edited or removed since the copy `fp` was taken of, plus
 * one when anything else changed. null when there is no fingerprint to compare with — the device
 * last agreed with the server before it kept one, so it cannot say how much is waiting.
 */
export function countChanges(S: AppState | null | undefined, fp: unknown) {
  if (!fp || typeof fp !== 'object') return null
  const now = syncFingerprint(S)
  const fingerprint = asMap(fp)
  let n = now.s !== fingerprint.s ? 1 : 0
  for (const k of LIST_KEYS) {
    const a = now[k]
    const b = asMap(fingerprint[k])
    for (const id of Object.keys(a)) if (a[id] !== b[id]) n++
    for (const id of Object.keys(b)) if (!(id in a)) n++
  }
  return n
}
