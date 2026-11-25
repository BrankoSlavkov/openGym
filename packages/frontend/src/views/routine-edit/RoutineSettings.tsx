import type { ProfileState } from '../../store/useStore.ts'
import { Row, SelectRow, Switch } from '../../components/ui.tsx'
import { RoutineFolderRow } from '../../components/RoutineFolder.tsx'
import { POLICIES_FOR, POLICY_NAME, POLICY_DESC, profileRule } from '../../lib/progression.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { MODE_HINT_BY_NAME, typeName } from './routine-type.ts'

// How the routine runs: its progression, folder, type and whether it is a deload.
export default function RoutineSettings({
  r,
  S,
  routineType,
  pickRoutineType,
  editRoutine,
}: {
  r: Routine
  S: ProfileState
  routineType: string
  pickRoutineType: (v: string) => void
  editRoutine: (fn: (routine: Routine) => void) => void
}) {
  return (
    <>
      <div className="sect-b" style={{ marginBottom: 16 }}>
        <SelectRow
          icon="chartLine"
          title="Progression"
          sheetTitle="Progression"
          value={r.prog || profileRule(S)}
          onChange={(v) =>
            editRoutine((routine) => {
              routine.prog = v
            })
          }
          options={POLICIES_FOR.reps.map((p) => ({ value: p, label: POLICY_NAME[p], subtitle: POLICY_DESC[p] }))}
        />
        {/* Its folder in Plan (Q11): a block, a goal, or Archive. */}
        <RoutineFolderRow r={r} />
        {/* How the routine runs (lib/circuit.js): set by set, or on the clock as one circuit. */}
        <SelectRow
          icon="stopwatch"
          title="Routine type"
          sheetTitle="Routine type"
          value={routineType}
          onChange={pickRoutineType}
          options={['regular', 'circuit', 'amrap', 'emom', 'intervals', 'runwalk'].map((v) => ({
            value: v,
            label: typeName(v),
            subtitle: v === 'regular' ? 'Set by set, at your own pace. Supersets welcome.' : MODE_HINT_BY_NAME[v],
          }))}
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
            checked={r.excludeFromProgression === true}
            onChange={(v: boolean) =>
              editRoutine((routine) => {
                if (v) routine.excludeFromProgression = true
                else delete routine.excludeFromProgression
              })
            }
          />
        </Row>
      </div>
      <div className="small dim" style={{ margin: '-10px 2px 16px' }}>
        {r.excludeFromProgression
          ? 'A deload routine opens at the numbers set here, so the progression above does not apply to it.' +
            ' ' +
            'The next regular target continues from the last included workout.'
          : (POLICY_DESC[r.prog || profileRule(S)] || POLICY_DESC.linear) +
            ' ' +
            'Applies to every exercise in this routine that does not set its own rule.'}
      </div>
    </>
  )
}
