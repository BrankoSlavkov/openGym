import type { AppState, EntryTarget, SetRow, SetSide } from '../../lib/domain-types.ts'
import type { LiveEntry, SetNumField } from '../workout-block-types.ts'
import { type EffortKind, modeOf, isBw, isPerSide, repStep, EFFORT, effortOf } from '../../lib/history.ts'
import { exOr } from '../../lib/exercises.ts'
import { cleanNum } from '../../lib/format.ts'
import { speedUnitOf, toSpeed, fromSpeed } from '../../lib/speed.ts'
import { byDistance, distUnitOf, distLabel, toDist, fromDist, distanceKmOf } from '../../lib/distance.ts'
import { clampIncline, INCLINE_STEP, clampLevel, cardioCol } from '../../lib/incline.ts'
import { weightIncrement, stepWeight } from '../../lib/progression.ts'
import { entryDbLoad, bellsIn, ownedWeightsFor, stepOwned } from '../../lib/dumbbells.ts'
import { usesBands } from '../../lib/bands.ts'

// (cardio speed, stored in km/h) converts it for the screen.
/** A set row's number column: the field it writes, its step and heading, how it reads and stores. */
export interface NumCol {
  f: SetNumField
  step: number
  dec: boolean
  hd: string
  /** An empty field is no value (incline, level), not 0. */
  opt?: boolean
  get?: (s: SetRow | null | undefined) => number | undefined
  view?: (v: number) => number
  store?: (v: number | null) => number | null
}
/** The effort column: the scale it walks and the field it writes (rir or rpe). */
export interface EffortCol {
  f: 'rir' | 'rpe'
  eff: EffortKind
  hd: string
}

export const viewOf = (col: NumCol, value: number | undefined) => (col.view && value != null ? col.view(value) : value)
// A column that reads its value from the whole row (cardio distance, #887: speed × time on a row
// logged by speed) has `get`; the others read their own field.
/** The number fields one side of a per-side row has. */
export type SideNumField = 'w' | 'r' | 'rir' | 'rpe' | 'sec'
export const isSideField = (f: SetNumField): f is SideNumField =>
  f === 'w' || f === 'r' || f === 'rir' || f === 'rpe' || f === 'sec'
export const sideNum = (sd: SetSide, f: SetNumField) => (isSideField(f) ? sd[f] : undefined)

export const valueOf = (col: NumCol, s: SetRow | null | undefined) => (col.get ? col.get(s) : s?.[col.f])

// The columns of one exercise block's set rows (ExerciseBlock.solid.tsx), from its mode and settings.
export function blockColumns({
  S,
  entry,
  ex,
  mode,
  cardio,
  timed,
  cfg,
  meaning,
}: {
  S: AppState
  entry: LiveEntry
  ex: ReturnType<typeof exOr>
  mode: ReturnType<typeof modeOf>
  cardio: boolean
  timed: boolean
  cfg: EntryTarget & { id: string }
  meaning: ReturnType<typeof entryDbLoad>
}) {
  const bw = !cardio && isBw(cfg)
  // A unilateral exercise logs each side on its own (issue #60): work rows render as an L and an
  // R sub-row, each with its own weight/reps/effort and done tick. Warm-ups stay single.
  const perSide = mode === 'reps' && isPerSide(cfg)
  // Resistance bands per set (lib/bands.js): band equipment, or switched on in the exercise's settings.
  const bandsHere = mode === 'reps' && usesBands(S, entry.id, entry.target)
  const loadStep = mode === 'reps' ? weightIncrement(cfg, S.unit) : 2.5
  // With the dumbbells you own listed (issue #376), + and − walk from bell to bell — 9, 11, 13 —
  // instead of along the increment's grid; an off-list weight goes to the nearest bell that way.
  // A machine's own stack (#688) is walked the same way: 5, 11.3, 18.1.
  const owned = mode === 'reps' ? ownedWeightsFor(S, cfg) : null
  // From the weight on screen: a stored 44.996 lb steps as the 45 it shows.
  const stepLoad = (v: number | undefined, step: number, dir: number) => {
    const c = cleanNum(v, step)
    return owned ? stepOwned(owned, c, dir) : stepWeight(c, step, dir)
  }
  // The weight column says what a dumbbell weight means when the exercise has said (#474): one
  // bell or both together. A one-arm exercise holds one bell, so its plain heading is already true.
  const bells = !bw && bellsIn(cfg) === 2 ? meaning : 'as'
  const loadCol: NumCol = {
    f: 'w',
    step: loadStep,
    dec: true,
    hd: bw
      ? `Added (${S.unit})`
      : bells === 'each'
        ? `Each (${S.unit})`
        : bells === 'total'
          ? `Both (${S.unit})`
          : `Weight (${S.unit})`,
  }
  // The reps column is the total in every mode, unilateral included — the stepper walks in
  // twos there so the number you land on is one you can actually split evenly.
  const repCol: NumCol = { f: 'r', step: repStep(cfg), dec: false, hd: 'Reps' }
  // A carry or a sled (Reddit, #1011): the metres first, then the load, like a timed hold's seconds.
  const distance = mode === 'distance'
  const col1: NumCol = cardio
    ? { f: 'min', step: 1, dec: false, hd: 'Duration (min)' }
    : timed
      ? { f: 'sec', step: 5, dec: false, hd: 'Seconds' }
      : distance
        ? { f: 'm', step: 5, dec: false, hd: 'Metres' }
        : loadCol
  // Speed is stored in km/h and shown in the profile's unit (lib/speed.js): `view` turns the
  // stored number into the one on screen, `store` the one typed or stepped back into km/h.
  const speedUnit = speedUnitOf(S)
  // Logged by distance instead (#887, lib/distance.js): the distance in km or mi, and the speed
  // worked out from it and the minutes. The column's heading switches between the two.
  const distUnit = distUnitOf(S)
  const byDist = cardio && byDistance(S, entry.id)
  const col2: NumCol = byDist
    ? {
        f: 'km',
        step: distUnit === 'mi' ? 0.1 : 0.5,
        dec: true,
        hd: `Distance (${distLabel(distUnit)})`,
        get: (s: SetRow | null | undefined) => {
          const km = distanceKmOf(s)
          return km > 0 ? Math.round(km * 10000) / 10000 : Number(s?.km) === 0 ? 0 : undefined
        },
        view: (v: number) => toDist(v, distUnit),
        store: (v: number | null) => fromDist(v, distUnit),
      }
    : cardio
      ? {
          f: 'speed',
          step: 0.5,
          dec: true,
          hd: speedUnit === 'mph' ? 'Speed (mph)' : 'Speed (km/h)',
          view: (v: number) => toSpeed(v, speedUnit),
          store: (v: number | null) => fromSpeed(v, speedUnit),
        }
      : timed || distance
        ? loadCol
        : repCol
  // Effort (RIR or RPE, whichever the profile logs) only makes sense for weighted rep sets,
  // not cardio/timed holds, and is opt-in since it adds a third stepper to every row. `opt`
  // because an unlogged effort is not the same as 0 — RIR 0 says the set went to failure.
  const kind = effortOf(S)
  const eff = kind === 'none' ? null : EFFORT[kind]
  // The effort column carries the scale key (`eff`) and its field name; unlike weight/reps it
  // is not a stepper — it opens a colour-coded picker (see effortCell). `f` is s.rir or s.rpe.
  // Cardio's third column is the treadmill's incline (lib/incline.js), on the exercises that have
  // one and on any whose rows already carry a grade. `opt` again: a cleared field is no incline,
  // and `store` keeps whatever is typed on the half percent between 0 and 40.
  // A bike, a rower or a cross trainer gets its resistance level there instead (cardioCol).
  const third = cardio ? cardioCol(ex, entry.sets) : null
  const inclineCol: NumCol | null =
    third === 'incline'
      ? { f: 'incline', step: INCLINE_STEP, dec: true, opt: true, hd: 'Incline (%)', store: clampIncline }
      : third === 'level'
        ? { f: 'level', step: 1, dec: false, opt: true, hd: 'Level', store: clampLevel }
        : null
  const col3: NumCol | EffortCol | null = cardio
    ? inclineCol
    : mode === 'reps' && eff && kind !== 'none'
      ? { f: eff.f, eff: kind, hd: eff.hd }
      : null
  return {
    bw,
    perSide,
    bandsHere,
    loadStep,
    owned,
    stepLoad,
    bells,
    loadCol,
    repCol,
    distance,
    col1,
    speedUnit,
    distUnit,
    byDist,
    col2,
    kind,
    eff,
    third,
    inclineCol,
    col3,
  }
}
