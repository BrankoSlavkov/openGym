// Spoken cues (Settings → Timer alerts → Spoken cues, off by default): the timer says what it
// knows without requiring a look at the screen.
//
//   rest starts      the next set: "Set 3, 80 kilos, 8 reps" (with the exercise's name first when
//                    the next set is another exercise's, as in a superset or after the last set)
//   10 s to go       "10 seconds" (rests of 20 seconds or more)
//   rest over        "Rest is over"
//   timed holds      "3", "2", "1", "Go!" through the count-in of a hold that starts by itself,
//                    and "3", "2", "1" at the end of every hold
//
// All of it in English, through lib/speech.ts (the browser's voice). Only while a workout runs and
// the page is visible.
// useUI calls these at the moments above; what to say is worked out here, from the state.
//
// Settings → Timer alerts → Voice (v1.4.5) adds a voice, a speed and a pitch (lib/speech.js), a
// style for the moments (lib/voice-styles.js: a line after the next set, at 10 s, at the end, on
// the last set and on a record) and clips of one's own per moment (lib/voice-clips.js), played
// instead of that moment's line. A clip and a spoken line never talk over each other: a line
// waits for a clip to finish, and a clip for the lines before it (by an estimate of how long
// they take to say).
import { isWarmupRow, isSideSet } from './workout-model.ts'
import { modeOf, supersetUnits } from './history.ts'
import { fmtNum } from './format.ts'
import { exerciseNameFor } from './exercise-name.ts'
import { EXIDX } from './exercises.ts'
import { viewEntry, exUnitOf } from './ex-unit.ts'
import { speak, voiceOpts } from './speech.ts'
import type { SpeechOptions } from './speech.ts'
import type { AppState, ActiveSession, CueMoment, SetRow, WeightUnit, WorkoutEntry } from './domain-types.ts'
import type { VoiceClip } from './voice-clips.ts'
import { pickLine, linesFor } from './voice-styles.ts'
import { pickClip, voiceClipsOf } from './voice-clips.ts'

/** Whether cues are on for this profile, and a workout is running. */
export const cuesOn = (S?: AppState | null | undefined): S is AppState & { active: ActiveSession } =>
  S?.spokenCues === true && !!S?.active

// The number a set row goes by: work sets and warm-ups are counted apart, a per-side timed pair is one.
function setNumber(sets: readonly SetRow[], i: number) {
  const warm = isWarmupRow(sets[i])
  const n = sets.slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
  return sets[i]?.side ? Math.ceil(n / 2) : n
}

const notDone = (s?: SetRow | undefined) => !!s && !(isSideSet(s) ? s.sides.L.done && s.sides.R.done : s.done)

/**
 * The set that comes after a rest started by entry `forIdx`: in a superset the next exercise of
 * the group that still has a set to do (round and round), else the same exercise, else the next
 * exercise down the list with one. `{ idx, i }` or null when the workout is done.
 */
type NextSet = { idx: number; i: number }

export function nextSetAfter(active?: ActiveSession | null | undefined, forIdx?: number | null): NextSet | null {
  if (!active) return null
  const entries = active.entries || []
  if (!entries.length) return null
  const firstOpen = (idx?: number | undefined) => {
    if (idx === undefined) return null
    const i = (entries[idx]?.sets || []).findIndex(notDone)
    return i >= 0 ? { idx, i } : null
  }
  const at =
    typeof forIdx === 'number' && Number.isInteger(forIdx) && forIdx >= 0 && forIdx < entries.length
      ? forIdx
      : active.cur || 0
  const unit = supersetUnits(entries).find((u) => u.includes(at)) || [at]
  if (unit.length > 1) {
    const k = unit.indexOf(at)
    for (let j = 1; j <= unit.length; j++) {
      const hit = firstOpen(unit[(k + j) % unit.length])
      if (hit) return hit
    }
  } else {
    const hit = firstOpen(at)
    if (hit) return hit
  }
  for (let j = 1; j < entries.length; j++) {
    const hit = firstOpen((at + j) % entries.length)
    if (hit) return hit
  }
  return null
}

const weightWords = (w: number, unit: WeightUnit) =>
  unit === 'lb'
    ? w === 1
      ? `${fmtNum(w)} pound`
      : `${fmtNum(w)} pounds`
    : w === 1
      ? `${fmtNum(w)} kilo`
      : `${fmtNum(w)} kilos`

/**
 * What to say for set `i` of `entry` ("Set 3, 80 kilos, 8 reps"). `name` (the exercise's) goes
 * first when given. Weights are read in the unit the exercise is shown in.
 */
export function setCueText(
  S: AppState,
  entry: WorkoutEntry,
  i: number,
  { name = null }: { name?: string | null } = {},
) {
  const sets = (viewEntry(S, entry) || entry).sets
  const s = sets?.[i]
  if (!s || !sets) return ''
  const unit = exUnitOf(S, entry.id)
  const mode = modeOf({ ...(entry.target || {}), id: entry.id })
  const parts = [isWarmupRow(s) ? 'Warm-up' : `Set ${setNumber(sets, i)}`]
  const w = Number(s.w) || 0
  if (mode === 'cardio') {
    const min = Number(s.min) || 0
    if (min > 0) parts.push(min === 1 ? `${fmtNum(min)} minute` : `${fmtNum(min)} minutes`)
  } else if (mode === 'time') {
    if (w > 0) parts.push(weightWords(w, unit))
    const sec = Number(s.sec ?? entry.target?.sec) || 0
    if (sec > 0) parts.push(sec === 1 ? `${sec} second` : `${sec} seconds`)
  } else {
    if (w > 0) parts.push(weightWords(w, unit))
    if (isSideSet(s)) {
      const r = Number(s.sides.L.r) || 0
      if (r > 0) parts.push(r === 1 ? `${r} rep per side` : `${r} reps per side`)
    } else {
      const r = Number(s.r) || 0
      if (r > 0) parts.push(r === 1 ? `${r} rep` : `${r} reps`)
    }
  }
  const line = parts.join(', ')
  return name ? `${name}. ${line}` : line
}

/** The line said when a rest starts after a set of entry `forIdx`, or '' when nothing is left. */
export function restStartText(S?: AppState | null | undefined, forIdx?: number | null) {
  const next = nextSetAfter(S?.active, forIdx)
  if (!next || !S?.active) return ''
  const entry = S.active.entries[next.idx]
  if (!entry) return ''
  const other = next.idx !== forIdx
  const ex = entry.id ? EXIDX[entry.id] : undefined
  const legacyName = 'n' in entry && typeof entry.n === 'string' ? entry.n : ''
  const name = other ? (ex ? exerciseNameFor(ex) : legacyName) || null : null
  return setCueText(S, entry, next.i, { name })
}

/** Whether the next set (`next`, from nextSetAfter) is the last work set of its exercise. */
export function isLastSet(active?: ActiveSession | null | undefined, next?: NextSet | null | undefined) {
  if (!next) return false
  const sets = active?.entries?.[next.idx]?.sets || []
  const s = sets[next.i]
  if (!s || isWarmupRow(s)) return false
  // The other half of a per-side pair is the same set.
  return !sets.some((x, j) => j !== next.i && notDone(x) && !isWarmupRow(x))
}

/* ------------------------------ the moments useUI calls ------------------------------ */

let readStore: (() => AppState | null | undefined) | null = null
/** useUI hands over how to read the profile (it owns no copy of it). */
export function bindCueState(get: typeof readStore) {
  readStore = get
}

const live = () => {
  const S = readStore?.()
  return cuesOn(S) && !(typeof document !== 'undefined' && document.hidden) ? S : null
}

// About how long a line takes to say, in ms: enough for a clip not to start over it.
export const speechMs = (text: string, rate = 1) =>
  Math.round((350 + String(text || '').length * 65) / (rate > 0 ? rate : 1))
const GAP = 150
let freeAt = 0 // when everything handed over so far should be done
let clipUntil = 0 // until when a clip is playing: a line waits for it

const sayNow = (S: AppState, text: string, opts: SpeechOptions = {}) => {
  const o = voiceOpts(S)
  speak(text, { ...o, ...opts }).catch?.(() => {})
  freeAt = Math.max(freeAt, Date.now()) + speechMs(text, o.rate)
}
const say = (S: AppState, text: string, opts: SpeechOptions = {}) => {
  if (!text) return
  if (opts.queue === false) {
    clipUntil = 0
    freeAt = Date.now()
    sayNow(S, text, opts)
    return
  }
  const wait = clipUntil - Date.now()
  if (wait > 0) {
    freeAt = Math.max(freeAt, clipUntil) + speechMs(text, voiceOpts(S).rate)
    setTimeout(() => {
      const now = readStore?.() || S
      speak(text, { ...voiceOpts(now), ...opts }).catch?.(() => {})
    }, wait)
    return
  }
  sayNow(S, text, opts)
}

// How a clip is played: through Web Audio. Resolves false when the file is not here.
let clipPlayer = async (clip: VoiceClip) => {
  const { mediaStore } = await import('./media-store.ts')
  if (!(await mediaStore.has(clip.m.hash))) return false
  const tone = 'u:' + clip.m.hash

  const { playUserTone, unlock } = await import('./sound.ts')
  unlock(true)
  return playUserTone(true, tone)
}
/** Test seam: how a clip is played. */
export function _setClipPlayer(fn: typeof clipPlayer) {
  clipPlayer = fn
}
export function _resetCueQueue() {
  freeAt = 0
  clipUntil = 0
}

// A clip after whatever was said before it; `fallback`, the moment's line, if it cannot play.
function playClip(S: AppState, clip: VoiceClip, fallback: string) {
  const now = Date.now()
  const start = Math.max(now, freeAt, clipUntil)
  const dur = Math.max(300, Math.round((Number(clip.m.dur) || 2) * 1000))
  clipUntil = freeAt = start + dur + GAP
  const go = () => {
    Promise.resolve()
      .then(() => clipPlayer(clip))
      .then(
        (ok) => {
          if (ok) return
          clipUntil = 0
          if (fallback) say(S, fallback)
        },
        () => {
          clipUntil = 0
          if (fallback) say(S, fallback)
        },
      )
  }
  if (start > now) setTimeout(go, start - now)
  else go()
}

/** A moment: a clip of one's own when it has one, else a line of the style ('' says nothing). */
function moment(S: AppState, name: CueMoment) {
  const clip = pickClip(S, name)
  if (clip) {
    playClip(S, clip, pickLine(S, name))
    return
  }
  say(S, pickLine(S, name))
}
const hasSomething = (S: AppState, name: CueMoment) => voiceClipsOf(S, name).length > 0 || linesFor(S, name).length > 0

export const cues = {
  /** A rest began after a set of entry `forIdx`: the next set, then the style's line for it. */
  restStarted(this: void, forIdx?: number | null) {
    const S = live()
    if (!S) return
    const next = nextSetAfter(S.active, forIdx)
    if (!next) return
    say(S, restStartText(S, forIdx))
    moment(S, isLastSet(S.active, next) && hasSomething(S, 'lastSet') ? 'lastSet' : 'restStart')
  },
  /** A rest's second ticked: 10 s before the end once, on rests long enough for it to help. */
  restLeft(this: void, left: number, total: number) {
    if (left === 10 && total >= 20) {
      const S = live()
      if (S) moment(S, 'tenLeft')
    }
  },
  /** The rest ran out on screen. */
  restOver(this: void) {
    const S = live()
    if (S) moment(S, 'restOver')
  },
  /** A set just earned a record trophy (views/Workout.jsx cheerRecord). */
  record(this: void) {
    const S = live()
    if (S) moment(S, 'record')
  },
  /** A count-in or the end of a hold: a number, cutting off whatever is still being said. */
  count(this: void, n: number) {
    if (n >= 1 && n <= 3) {
      const S = live()
      if (S) say(S, String(n), { queue: false })
    }
  },
  /** The count-in is over and the hold begins. */
  go(this: void) {
    const S = live()
    if (S) say(S, 'Go!', { queue: false })
  },
}

/** The line the Settings row says when tried: what a rest would announce. */
export const sampleCue = (unit: WeightUnit = 'kg') =>
  ['Set 3', weightWords(unit === 'lb' ? 185 : 80, unit), '8 reps'].join(', ')
