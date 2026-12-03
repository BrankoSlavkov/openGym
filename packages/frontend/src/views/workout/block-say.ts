import type { AppState, SetRow } from '../../lib/domain-types.ts'
import type { LiveEntry, Side } from '../workout-block-types.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { nameIn, said } from '../../lib/a11y-name.ts'
import { isWarmupRow, isFailureSet } from '../../lib/workout-model.ts'
import { setTrendsFor, trendLabel } from '../../lib/set-trend.ts'
import { setTagOf, setTagName } from '../../lib/set-tags.ts'
import { setNumberAt } from './set-ops.ts'

// What a screen reader calls the rows and controls of one exercise block (ExerciseBlock.solid.tsx).
export function blockSay({
  S,
  entry,
  entryIdx,
  ex,
  compact,
  listed,
  trends,
}: {
  S: AppState
  entry: LiveEntry
  entryIdx: number
  ex: ReturnType<typeof exOr>
  compact?: boolean
  listed?: boolean
  trends: ReturnType<typeof setTrendsFor> | null
}) {
  const trendSay = (i: number, label: string) => {
    const tr = trends?.[i]
    return tr ? label + ', ' + trendLabel(tr, S.unit) : label
  }
  const setTitle = (s: SetRow | undefined, i: number) =>
    isWarmupRow(s) ? 'Warm-up' : sideTagOf(s) ? `Set ${setNumOf(s, i)} (${sideTagOf(s)})` : `Set ${setNumOf(s, i)}`
  // The set number is the set's own menu: drop / burst / remove — three things that used to
  // sit as chips and an X on every single row.
  // A timed per-side exercise plans in L/R pairs (buildWorkSets, addSet below), so the two
  // halves of a pair read as one set number — "Set 1 — Left" then "Set 1 — Right" — rather than
  // counting every row and making the second half look like an extra set.
  const setNumOf = (_s: SetRow | undefined, i: number) => setNumberAt(entry.sets, i)
  const sideTagOf = (s: SetRow | undefined) => (s?.side === 'L' ? 'Left' : s?.side === 'R' ? 'Right' : null)
  // What a screen reader calls a row (P4): "Set 2", "Set 2 (Left)", and "Warm-up 1" for a warm-up,
  // whose number starts over, so it no longer shares "Set 1" with the first work set. Every
  // control in the row carries it (inSet), since each row has the same steppers and fields:
  // "Set 2: Weight (kg)", "Set 2: Reps: Increase". `side` names one half of an L/R stack.
  const setSay = (s: SetRow | undefined, i: number, side?: Side) => {
    const n = setNumOf(s, i),
      tag = side ? (side === 'L' ? 'Left' : 'Right') : sideTagOf(s)
    if (isWarmupRow(s)) return tag ? `Warm-up ${n}` + ' (' + tag + ')' : `Warm-up ${n}`
    return tag ? `Set ${n} (${tag})` : `Set ${n}`
  }
  // With several exercises on screen (a superset, the list views) every one of them has a
  // "Set 1", so there the exercise comes last in the name: "Set 1: Reps, Barbell Curl".
  // The same exercise twice in one session (squats, then back-off squats at the end): its place
  // in the session goes with the name, "5. Squat", as the routine editor does it.
  const several = !!(compact || listed)
  const exSay =
    (S.active?.entries ?? []).filter((x) => x.id === entry.id).length > 1
      ? `${entryIdx + 1}. ${exerciseNameText(ex)}`
      : exerciseNameText(ex)
  const inEx = (label: string) => (several ? label + ', ' + said(exSay) : label)
  const inSet = (s: SetRow | undefined, i: number, label: string, side?: Side) =>
    inEx(nameIn(setSay(s, i, side), label))
  // A drop or a burst under a row: "Set 2: Drop 1: Reps".
  const subSay = (s: SetRow | undefined, i: number, sub: string, label: string | null, side?: Side) =>
    inSet(s, i, label ? nameIn(sub, label) : sub, side)
  const doneSay = (s: SetRow | undefined, i: number, side?: Side) => {
    if (isWarmupRow(s)) return inSet(s, i, 'Done', side)
    const tag = side ? (side === 'L' ? 'Left' : 'Right') : sideTagOf(s)
    return inEx(tag ? `Set ${setNumOf(s, i)} (${tag}) done` : `Set ${setNumOf(s, i)} done`)
  }
  const failSay = (s: SetRow, label: string) => {
    const tag = setTagOf(s)
    const l = isFailureSet(s) ? label + ', ' + 'Taken to failure' : label
    return tag ? l + ', ' + setTagName(tag.id) : l
  }
  return { trendSay, setTitle, setNumOf, sideTagOf, setSay, several, exSay, inEx, inSet, subSay, doneSay, failSay }
}
