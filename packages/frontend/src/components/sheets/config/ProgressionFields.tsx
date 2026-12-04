/** @jsxImportSource @solidjs/web */
/* ============================ exercise config ============================ */
// Progression settings for one exercise (issue #17), in Solid (migration-plan.md, B7; was
// ProgressionFields.tsx). Shown inside the config sheet because "how does this lift go up" belongs
// next to sets and reps, not in a separate screen. Left on "follow the routine" it inherits, so most
// people never touch it. The rules are lib/progression.ts; the sheet's helpers progression-core.ts.
import { createMemo, Show } from 'solid-js'
import { fmtNum } from '../../../lib/format.ts'
import { isBw } from '../../../lib/history.ts'
import { policyFor, POLICIES_FOR, POLICY_NAME, POLICY_DESC, dupReps } from '../../../lib/progression.ts'
import { normalizeRepRange } from '../../../lib/rep-range.ts'
import { backoffWeights } from '../../../lib/backoff.ts'
import type { ExerciseMode, ProgressionPolicy, Routine, WeightUnit } from '../../../lib/domain-types.ts'
import Toggle from '../../ui/Switch.solid.tsx'
import { Row } from '../../ui/list.solid.tsx'
import { SelectRow } from '../../ui/select.solid.tsx'
import type { Ex } from '../shared/store.ts'
import ProgressionSteppers from './ProgressionSteppers.solid.tsx'
import {
  backoffOffered,
  climbsRange,
  type ConfigDraft,
  type Freestyle,
  progressionStepIsValid,
  progressionStepOf,
  ruleOptions,
  type SetDraft,
  weightlessOf,
  withRule,
} from './progression-core.ts'

export interface ProgressionFieldsProps {
  ex: Ex
  mode: ExerciseMode
  c: ConfigDraft
  setC: SetDraft
  routine?: Pick<Routine, 'prog'> | null
  unit: WeightUnit | undefined
  perSide: boolean
  bw: boolean
  fallback: ProgressionPolicy
  freestyle?: Freestyle
}

export default function ProgressionFields(props: ProgressionFieldsProps) {
  const options = createMemo(() => ruleOptions(POLICIES_FOR[props.mode] || ['off'], props.c, props.bw))
  const inherited = createMemo(() => policyFor({ id: props.ex.id }, props.routine, props.mode, props.fallback))
  // Freestyle has no routine to follow (#910). An exercise added there opens at what you did last
  // time (#50, lib/session-start.ts buildSessionEntry) whatever rule it says, so the add and swap
  // sheets (`freestyle: 'add'`) offer no rule. A freestyle exercise's own settings mid-workout
  // (`'edit'`) rebuild its rows: with no rule at the numbers saved, with one picked by that rule
  // (Workout.tsx openProgressionSettings). It said "Follow the routine (Linear progression)".
  const active = createMemo<ProgressionPolicy>(() =>
    props.freestyle === 'add' || (props.freestyle && !props.c.prog)
      ? 'off'
      : policyFor({ ...props.c, id: props.ex.id }, props.routine, props.mode, props.fallback),
  )
  const inc = createMemo(() => progressionStepOf(props.c, props.mode, props.ex, props.unit))
  const canBackoff = createMemo(() => backoffOffered(props.c, props.mode, props.ex, props.bw))
  const backoff = createMemo(() => canBackoff() && props.c.backoff === true)
  const weightless = createMemo(() => weightlessOf(props.c, props.mode, props.bw))
  const invalid = createMemo(() => !progressionStepIsValid(inc(), active(), backoff(), weightless()))
  // "26 → 24 → 22 kg": what the sets will open at, from the weight and step typed above.
  const preview = createMemo(() => {
    const c = props.c
    return backoff() && c.weight != null && c.weight > 0 && inc() > 0
      ? backoffWeights(c.weight, Math.max(1, Math.round(c.sets ?? NaN) || 1), inc())
          .map(fmtNum)
          .join(' → ') +
          ' ' +
          props.unit
      : ''
  })
  const stride = createMemo(() => (props.mode === 'reps' && props.perSide ? 2 : 1))
  const range = createMemo(() =>
    climbsRange(active()) ? normalizeRepRange(props.c.reps, props.c.repsMin, stride()) : null,
  )
  const epleyEligible = createMemo(
    () =>
      props.mode === 'reps' &&
      !isBw({ ...props.c, id: props.ex.id }) &&
      (active() === 'linear' || climbsRange(active())),
  )
  const setRule = (v: ProgressionPolicy | '') =>
    props.setC((x) => withRule(x, v, props.ex, props.routine, props.mode, props.fallback, stride()))
  return (
    <Show when={options().length >= 2}>
      <h4 class="sec">Progression</h4>
      <Show
        when={props.freestyle !== 'add'}
        fallback={
          <div class="small dim" style={{ 'margin-bottom': '18px' }}>
            Freestyle repeats what you did last time, with no progression rule. Rules apply to exercises in a routine.
          </div>
        }
      >
        <div class="sect-b" style={{ 'margin-bottom': '8px' }}>
          <SelectRow
            title="Rule"
            sheetTitle="Progression"
            value={props.c.prog || ''}
            onChange={setRule}
            options={[
              {
                value: '' as const,
                label: props.freestyle ? 'No rule (freestyle)' : `Follow the routine (${POLICY_NAME[inherited()]})`,
              },
              ...options().map((p) => ({ value: p, label: POLICY_NAME[p] })),
            ]}
          />
        </div>
        <div class="small dim" style={{ 'margin-bottom': active() === 'off' ? '18px' : '10px' }}>
          {props.freestyle && !props.c.prog
            ? 'Freestyle keeps the numbers you set. A rule picked here applies to this workout only.'
            : POLICY_DESC[active()]}
        </div>
      </Show>
      <Show when={weightless() && active() !== 'off'}>
        <div class="small dim" style={{ 'margin-bottom': '12px' }}>
          Nothing to add in weight here: it goes up in reps, then sets.
        </div>
      </Show>
      <Show
        when={(active() !== 'off' || backoff()) && (!weightless() || climbsRange(active()) || active() === 'triple')}
      >
        <ProgressionSteppers
          mode={props.mode}
          c={props.c}
          setC={props.setC}
          unit={props.unit}
          active={active()}
          inc={inc()}
          invalid={invalid()}
          weightless={weightless()}
          epleyEligible={epleyEligible()}
          stride={stride()}
          range={range()}
        />
      </Show>
      {/* What the three undulating days ask for, from the reps above. */}
      <Show when={active() === 'undulating' && props.mode === 'reps'}>
        <div class="small dim" style={{ 'margin-top': '-8px', 'margin-bottom': '18px' }}>
          {`Medium ${dupReps(props.c, 'medium')} reps · heavy ${dupReps(props.c, 'heavy')} · light ${dupReps(props.c, 'light')}`}
        </div>
      </Show>
      <Show when={invalid()}>
        <div class="small" role="alert" style={{ color: 'var(--red)', 'margin-top': '-10px', 'margin-bottom': '18px' }}>
          Enter a positive step to use this progression rule.
        </div>
      </Show>
      {/* Off by default and only written when on, so every plan saved before it stays the shape
        it was. The step is the one above: the gear's own increment, set once per exercise. */}
      <Show when={canBackoff()}>
        <div class="sect-b" style={{ 'margin-bottom': '8px' }}>
          <Row
            icon="steps"
            iconTint="var(--acc)"
            title="Back-off sets"
            subtitle="Each set one step lighter than the one before. The weight above is the first set."
          >
            <Toggle checked={backoff()} onChange={(v) => props.setC((x) => ({ ...x, backoff: v || undefined }))} />
          </Row>
        </div>
        <div class="small dim" style={{ 'margin-bottom': '18px' }}>
          {backoff()
            ? preview()
              ? `Sets open at ${preview()}. The first set goes up when every set reaches its reps, and the rest follow it.`
              : 'The first set goes up when every set reaches its reps, and the rest follow it.'
            : 'All sets at the same weight.'}
        </div>
      </Show>
    </Show>
  )
}
