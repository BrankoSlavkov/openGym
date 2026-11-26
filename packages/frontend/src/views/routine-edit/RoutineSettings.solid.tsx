/** @jsxImportSource @solidjs/web */
import type { ProfileState } from '../../store/useStore.ts'
import { Row, SelectRow, Switch } from '../../components/ui.solid.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { POLICIES_FOR, POLICY_NAME, POLICY_DESC, profileRule } from '../../lib/progression.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { RoutineFolderRow } from './react-routine-parts.ts'
import { MODE_HINT_BY_NAME, typeName } from './routine-type.ts'

const PROGRESSION_OPTIONS = POLICIES_FOR.reps.map((p) => ({
  value: p,
  label: POLICY_NAME[p],
  subtitle: POLICY_DESC[p],
}))
const TYPE_OPTIONS = ['regular', 'circuit', 'amrap', 'emom', 'intervals', 'runwalk'].map((v) => ({
  value: v,
  label: typeName(v),
  subtitle: v === 'regular' ? 'Set by set, at your own pace. Supersets welcome.' : MODE_HINT_BY_NAME[v],
}))

// How the routine runs: its progression, folder, type and whether it is a deload.
export default function RoutineSettings(props: {
  r: Routine
  S: ProfileState
  routineType: string
  pickRoutineType: (v: string) => void
  editRoutine: (fn: (routine: Routine) => void) => void
}) {
  const rule = () => props.r.prog || profileRule(props.S)
  return (
    <>
      <div class="sect-b" style={{ 'margin-bottom': '16px' }}>
        <SelectRow
          icon="chartLine"
          title="Progression"
          sheetTitle="Progression"
          value={rule()}
          onChange={(v) =>
            props.editRoutine((routine) => {
              routine.prog = v
            })
          }
          options={PROGRESSION_OPTIONS}
        />
        {/* Its folder in Plan (Q11): a block, a goal, or Archive. Still React (C7a). */}
        <ReactIsland component={RoutineFolderRow} props={{ r: props.r }} />
        {/* How the routine runs (lib/circuit.ts): set by set, or on the clock as one circuit. */}
        <SelectRow
          icon="stopwatch"
          title="Routine type"
          sheetTitle="Routine type"
          value={props.routineType}
          onChange={(v) => props.pickRoutineType(v)}
          options={TYPE_OPTIONS}
        />
        {/* Two controls that read alike and are not (issue #294). Progression picks how this
          routine's own targets move, and "No automatic progression" keeps them where they are.
          This switch decides whether the routine's workouts count at all: a deload routine's
          sessions open at its own numbers and are never the baseline the next regular session
          progresses from (session-start.ts, history.ts entryExcluded). */}
        <Row
          icon="chartLineSlash"
          iconTint="var(--orange)"
          title="Deload routine"
          subtitle="Its workouts do not count toward progression. They still show in history and statistics."
        >
          <Switch
            checked={props.r.excludeFromProgression === true}
            onChange={(v: boolean) =>
              props.editRoutine((routine) => {
                if (v) routine.excludeFromProgression = true
                else delete routine.excludeFromProgression
              })
            }
          />
        </Row>
      </div>
      <div class="small dim" style={{ margin: '-10px 2px 16px' }}>
        {props.r.excludeFromProgression
          ? 'A deload routine opens at the numbers set here, so the progression above does not apply to it.' +
            ' ' +
            'The next regular target continues from the last included workout.'
          : (POLICY_DESC[rule()] || POLICY_DESC.linear) +
            ' ' +
            'Applies to every exercise in this routine that does not set its own rule.'}
      </div>
    </>
  )
}
