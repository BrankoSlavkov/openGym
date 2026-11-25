import type { Dispatch, SetStateAction } from 'react'
import { isAssisted } from '../../../lib/exercises.ts'
import { fmtNum } from '../../../lib/format.ts'
import { isBw, type SlotCfg } from '../../../lib/history.ts'
import Stepper from '../../Stepper.tsx'
import { Switch, SelectRow, Row } from '../../ui.tsx'
import { nextStep } from '../../../lib/weight-step.ts'
import {
  policyFor,
  defaultIncrement,
  POLICIES_FOR,
  POLICY_NAME,
  POLICY_DESC,
  MAX_TRIPLE_SETS,
  DENSITY_FLOOR,
  dupReps,
} from '../../../lib/progression.ts'
import { normalizeRepRange } from '../../../lib/rep-range.ts'
import { backoffWeights } from '../../../lib/backoff.ts'
import type { ExerciseMode, Intensifier, ProgressionPolicy, Routine, WeightUnit } from '../../../lib/domain-types.ts'
import type { Ex } from '../shared/store.ts'

/* ============================ exercise config ============================ */
// Progression settings for one exercise (issue #17). Shown inside the config sheet because
// "how does this lift go up" belongs next to sets and reps, not in a separate screen. Left
// on "follow the routine" it inherits, so most people never touch it.
export const progressionStepOf = (c: SlotCfg, mode: ExerciseMode, ex: Ex, unit: WeightUnit | undefined): number =>
  c.inc != null && c.inc >= 0 ? c.inc : mode === 'time' ? 5 : defaultIncrement(ex.id, unit)
// Back-off sets step down by the same Step, so a plan using them needs one even with no rule.
// Bodyweight reps with nothing added (#583) have no load to step: they climb in reps, then sets
// (lib/progression.ts climbsReps), so no step is asked for there.
export const progressionStepIsValid = (step: number, policy: ProgressionPolicy, backoff = false, weightless = false) =>
  weightless || (policy === 'off' && !backoff) || (Number.isFinite(step) && step > 0)
export const weightlessOf = (c: SlotCfg, mode: ExerciseMode, bw: boolean) =>
  mode === 'reps' && bw && !(Number(c.weight) > 0)
// Back-off sets (lib/backoff.ts) are offered where there is a load to step down: rep work on a
// loaded exercise, not a pyramid (it owns each set), not a rest-pause (one work set), not an
// assistance machine (less load is harder there).
export const backoffOffered = (c: SlotCfg, mode: ExerciseMode, ex: Ex, bw: boolean) =>
  mode === 'reps' &&
  !bw &&
  !isAssisted({ ...c, id: ex.id }) &&
  !(Array.isArray(c.pyramid) && c.pyramid.length) &&
  c.intensifier?.type !== 'restpause'

// Double and triple progression both climb a rep range (`repsMin`..`reps`), so the sheet keeps it
// normalised for either.
export const climbsRange = (policy: ProgressionPolicy): boolean =>
  policy === 'double' || policy === 'steady' || policy === 'triple'
// Triple progression's set ceiling while it is being edited: never below the starting sets.
export const setsMaxOf = (c: SlotCfg) =>
  Math.max(Math.max(1, Math.round(c.sets ?? NaN) || 1), Math.min(MAX_TRIPLE_SETS, Math.round(c.setsMax ?? NaN) || 0))

/** The config sheet's draft: a slot, plus a pyramid kept aside while the toggle is off. */
export type ConfigDraft = SlotCfg & { pyramidDraft?: SlotCfg['pyramid'] }
/** Which freestyle sheet this is: adding or swapping (no rule offered), or an exercise's own settings. */
export type Freestyle = 'add' | 'edit' | false
interface ProgressionFieldsProps {
  ex: Ex
  mode: ExerciseMode
  c: ConfigDraft
  setC: Dispatch<SetStateAction<ConfigDraft>>
  routine?: Pick<Routine, 'prog'> | null
  unit: WeightUnit | undefined
  perSide: boolean
  bw: boolean
  fallback: ProgressionPolicy
  freestyle?: Freestyle
}
export function ProgressionFields({
  ex,
  mode,
  c,
  setC,
  routine,
  unit,
  perSide,
  bw,
  fallback,
  freestyle,
}: ProgressionFieldsProps) {
  // Triple progression adds sets and then load. Bodyweight work with nothing added already climbs
  // reps and then sets on its own (the rep ceiling below), and has no load to finish the cycle
  // with, so it is not offered there.
  // Undulating days and shorter rests move a load too, so the same holds for them.
  const LOADED_ONLY: ProgressionPolicy[] = ['triple', 'undulating', 'density']
  const options = (POLICIES_FOR[mode] || ['off']).filter(
    (p) => !LOADED_ONLY.includes(p) || !bw || (c.weight ?? 0) > 0 || c.prog === p,
  )
  if (options.length < 2) return null
  const inherited = policyFor({ id: ex.id }, routine, mode, fallback)
  // Freestyle has no routine to follow (#910). An exercise added there opens at what you did last
  // time (#50, lib/session-start.ts buildSessionEntry) whatever rule it says, so the add and swap
  // sheets (`freestyle: 'add'`) offer no rule. A freestyle exercise's own settings mid-workout
  // (`'edit'`) rebuild its rows: with no rule at the numbers saved, with one picked by that rule
  // (Workout.tsx openProgressionSettings). It said "Follow the routine (Linear progression)".
  const active =
    freestyle === 'add' || (freestyle && !c.prog) ? 'off' : policyFor({ ...c, id: ex.id }, routine, mode, fallback)
  const inc = progressionStepOf(c, mode, ex, unit)
  const canBackoff = backoffOffered(c, mode, ex, bw)
  const backoff = canBackoff && c.backoff === true
  const weightless = weightlessOf(c, mode, bw)
  const invalid = !progressionStepIsValid(inc, active, backoff, weightless)
  // "26 → 24 → 22 kg": what the sets will open at, from the weight and step typed above.
  const preview =
    backoff && c.weight != null && c.weight > 0 && inc > 0
      ? backoffWeights(c.weight, Math.max(1, Math.round(c.sets ?? NaN) || 1), inc)
          .map(fmtNum)
          .join(' → ') +
        ' ' +
        unit
      : ''
  const stride = mode === 'reps' && perSide ? 2 : 1
  const range = climbsRange(active) ? normalizeRepRange(c.reps, c.repsMin, stride) : null
  const epleyEligible = mode === 'reps' && !isBw({ ...c, id: ex.id }) && (active === 'linear' || climbsRange(active))
  // What is typed is shown as typed, 0 for an emptied field included: shown as the default 90
  // instead, the field could not be emptied to type a new percentage.
  const deloadPercent = Math.round(
    (c.deloadFactor != null && Number.isFinite(Number(c.deloadFactor)) ? Number(c.deloadFactor) : 0.9) * 100,
  )
  const setRule = (v: ProgressionPolicy | '') =>
    setC((x) => {
      const next: ConfigDraft = { ...x, prog: v || undefined }
      // Greyskull's final set is taken to failure by design, so choosing it here switches "Last set
      // to failure" on too, unless it was already decided. Only the sheet's draft: nothing is
      // written until Save, and a plan saved before stays what it was.
      if (v === 'greyskull' && next.lastToFailure == null) next.lastToFailure = true
      const picked = policyFor({ ...next, id: ex.id }, routine, mode, fallback)
      // Triple progression opens with room for two more sets, the usual 3 to 5.
      if (picked === 'triple' && !((next.setsMax ?? 0) > 0))
        next.setsMax = Math.min(MAX_TRIPLE_SETS, Math.max(1, Math.round(next.sets ?? NaN) || 1) + 2)
      return climbsRange(picked) ? { ...next, ...normalizeRepRange(next.reps, next.repsMin, stride) } : next
    })
  return (
    <>
      <h4 className="sec">Progression</h4>
      {freestyle === 'add' ? (
        <div className="small dim" style={{ marginBottom: 18 }}>
          Freestyle repeats what you did last time, with no progression rule. Rules apply to exercises in a routine.
        </div>
      ) : (
        <>
          <div className="sect-b" style={{ marginBottom: 8 }}>
            <SelectRow
              title="Rule"
              sheetTitle="Progression"
              value={c.prog || ''}
              onChange={setRule}
              options={[
                {
                  value: '' as const,
                  label: freestyle ? 'No rule (freestyle)' : `Follow the routine (${POLICY_NAME[inherited]})`,
                },
                ...options.map((p) => ({ value: p, label: POLICY_NAME[p] })),
              ]}
            />
          </div>
          <div className="small dim" style={{ marginBottom: active === 'off' ? 18 : 10 }}>
            {freestyle && !c.prog
              ? 'Freestyle keeps the numbers you set. A rule picked here applies to this workout only.'
              : POLICY_DESC[active]}
          </div>
        </>
      )}
      {/* Double progression on a weighted exercise fills this row with four steppers; `cfgrow-4`
        lets it wrap into two pairs on phones, where four abreast left the inputs a few px wide. */}
      {weightless && active !== 'off' && (
        <div className="small dim" style={{ marginBottom: 12 }}>
          Nothing to add in weight here: it goes up in reps, then sets.
        </div>
      )}
      {(active !== 'off' || backoff) && (!weightless || climbsRange(active) || active === 'triple') && (
        <div
          className={'row cfgrow' + ((active === 'double' && epleyEligible) || active === 'triple' ? ' cfgrow-4' : '')}
          style={{ marginBottom: 18 }}
        >
          {!weightless && (
            <Stepper
              label={mode === 'time' ? 'Step (seconds)' : `Step (${unit})`}
              value={inc}
              step={mode === 'time' ? 5 : 1.25}
              decimal={mode !== 'time'}
              invalid={invalid}
              className={invalid ? 'invalid' : ''}
              onStep={mode === 'time' ? undefined : (v, _s, dir) => nextStep(v, dir, unit)}
              onChange={(v) => setC((x) => ({ ...x, inc: v }))}
            />
          )}
          {climbsRange(active) && (
            <>
              {/* The draft stays as typed: normalising on every keystroke turned "12" into 92 (the
            "1" was pulled above the lower bound first). Save and the engine normalise anyway. */}
              <Stepper
                label="Reps from"
                value={c.repsMin ?? range?.repsMin ?? null}
                step={stride}
                decimal={false}
                onChange={(v) => setC((x) => ({ ...x, repsMin: v }))}
              />
              <Stepper
                label="Reps up to"
                value={c.reps ?? range?.reps ?? null}
                step={stride}
                decimal={false}
                onChange={(v) => setC((x) => ({ ...x, reps: v }))}
              />
            </>
          )}
          {/* Where triple progression stops adding sets; the Sets above are where it starts. */}
          {active === 'triple' && (
            <Stepper
              label="Sets up to"
              value={c.setsMax ?? setsMaxOf(c)}
              step={1}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, setsMax: v }))}
            />
          )}
          {epleyEligible && (
            <Stepper
              label="Deload 1RM (%)"
              value={deloadPercent}
              step={5}
              min={50}
              max={95}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, deloadFactor: Number(v) / 100 }))}
            />
          )}
          {/* Shorter rests stop at this floor; the start is the exercise's own rest (or the default). */}
          {active === 'density' && (
            <Stepper
              label="Rest down to (s)"
              value={c.restMin ?? DENSITY_FLOOR}
              step={15}
              min={15}
              max={600}
              decimal={false}
              onChange={(v) => setC((x) => ({ ...x, restMin: v }))}
            />
          )}
        </div>
      )}
      {/* What the three undulating days ask for, from the reps above. */}
      {active === 'undulating' && mode === 'reps' && (
        <div className="small dim" style={{ marginTop: -8, marginBottom: 18 }}>
          {`Medium ${dupReps(c, 'medium')} reps · heavy ${dupReps(c, 'heavy')} · light ${dupReps(c, 'light')}`}
        </div>
      )}
      {invalid && (
        <div className="small" role="alert" style={{ color: 'var(--red)', marginTop: -10, marginBottom: 18 }}>
          Enter a positive step to use this progression rule.
        </div>
      )}
      {/* Off by default and only written when on, so every plan saved before it stays the shape
        it was. The step is the one above: the gear's own increment, set once per exercise. */}
      {canBackoff && (
        <>
          <div className="sect-b" style={{ marginBottom: 8 }}>
            <Row
              icon="steps"
              iconTint="var(--acc)"
              title="Back-off sets"
              subtitle="Each set one step lighter than the one before. The weight above is the first set."
            >
              <Switch checked={backoff} onChange={(v) => setC((x) => ({ ...x, backoff: v || undefined }))} />
            </Row>
          </div>
          <div className="small dim" style={{ marginBottom: 18 }}>
            {backoff
              ? preview
                ? `Sets open at ${preview}. The first set goes up when every set reaches its reps, and the rest follow it.`
                : 'The first set goes up when every set reaches its reps, and the rest follow it.'
              : 'All sets at the same weight.'}
          </div>
        </>
      )}
    </>
  )
}

// The drop-set and rest-pause fields take what is typed and are held to their minimums once left
// (Stepper `min`). A sheet saved from a field still being typed in is held to them here: an
// emptied weight drop would otherwise plan drops at the same weight.
export const intensifierToSave = (x: Intensifier): Intensifier =>
  x.type === 'dropset'
    ? (({ on, ...rest }): Intensifier => ({
        ...rest,
        count: Math.max(1, Math.round(Number(x.count)) || 0),
        pct: Math.max(5, Number(x.pct) || 0),
        ...(on === 'last' ? { on: 'last' as const } : {}),
      }))(x)
    : x.type === 'restpause'
      ? {
          ...x,
          totalReps: Math.max(1, Math.round(Number(x.totalReps)) || 0),
          restSec: Math.max(5, Number(x.restSec) || 0),
        }
      : x.type === 'cluster'
        ? { ...x, size: Math.max(1, Math.round(Number(x.size)) || 0), restSec: Math.max(5, Number(x.restSec) || 0) }
        : x
