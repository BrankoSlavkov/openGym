/** @jsxImportSource @solidjs/web */
// One role of the balance check (StructuralBalance.solid.tsx): its lift, the verdict and the number
// against the table's target, and what to do about it (migration-plan.md, C5).
import { createMemo, Show } from 'solid-js'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { balanceStatusView } from '../../lib/structuralBalance-view.ts'
import { EVALUATION_MODES } from '../../lib/structuralBalanceTemplates.ts'
import type { BalanceRole, BalanceStatus, computeBalance } from '../../lib/structuralBalance.ts'
import { Button } from '../../components/ui.solid.ts'
import { bwSheet } from '../../components/sheets/solid-sheets-lazy.ts'

type BalanceResult = ReturnType<typeof computeBalance>[number]

const STATUS_COLOR: Record<BalanceStatus, string> = {
  // Words, so the ink shades: the fills were 2:1 and less on the light theme's white card.
  balanced: 'var(--green-ink)',
  borderline: 'var(--gold-ink)',
  weak: 'var(--red-ink)',
  'no-data': 'var(--label-2)',
}
const block = { display: 'block' }
const note = { display: 'block', color: 'var(--label-2)' }

export default function BalanceRow(props: {
  result: BalanceResult
  role: BalanceRole
  onChange: () => void
  onDefault: () => void
}) {
  const view = createMemo(() => balanceStatusView(props.result.status, props.result.needsAnchor))
  // The exercise the number came from when there is one, otherwise the one this role is set to:
  // a role you just pointed at an exercise should name it, logged or not.
  const ex = createMemo(() => {
    const id = props.result.mappedExerciseId || props.result.configuredExerciseId
    return id ? exOr(id) : null
  })
  const valueText = createMemo(() => {
    const r = props.result
    const reps = props.role.evaluationMode === EVALUATION_MODES.REP_COUNT
    const actual = r.status === 'no-data' ? '–' : reps ? r.current?.r : `${Math.round(r.actualPct ?? 0)}%`
    return `${actual} / ${r.targetPct}${reps ? '' : '%'}`
  })
  return (
    <div
      class="mrow"
      data-role-id={props.result.roleId}
      data-status={props.result.status}
      style={{ 'flex-direction': 'column', 'align-items': 'stretch', gap: '6px', 'padding-block': '10px' }}
    >
      <div style={{ display: 'flex', 'justify-content': 'space-between', gap: '12px' }}>
        {/* `.mrow .nm` keeps to one line, and its ellipsis never reaches these block lines: a label
            is cut off mid-word instead, and what goes is its reps and "each hand", what the
            standard asks for. So here the name wraps. */}
        <span class="nm" style={{ 'min-width': 0, 'white-space': 'normal', 'overflow-wrap': 'anywhere' }}>
          <span style={block}>{props.role.label}</span>
          <span class="small dim" style={block}>
            <span class={ex() ? exerciseNameClass(ex()) : ''} data-exercise-name>
              {ex() ? exerciseNameFor(ex()) : null}
            </span>
            {props.result.isOverridden ? ' · Custom' : ''}
          </span>
          <Show when={props.result.needsBodyweight}>
            <span class="small" data-needs-bodyweight style={note}>
              Log your body weight to score this lift.
            </span>
          </Show>
          <Show when={props.result.needsAnchor}>
            <span class="small" data-needs-anchor style={note}>
              Log the anchor lift to score this one.
            </span>
          </Show>
        </span>
        <span class="v" style={{ 'text-align': 'end', 'flex-shrink': 0 }}>
          <span style={{ color: STATUS_COLOR[props.result.status] }}>{view().label}</span>
          <span class="dim small" style={block}>
            {valueText()}
          </span>
        </span>
      </div>
      <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
        {/* One set of these per lift, so each says which lift it is for (P4). */}
        <Show when={props.result.needsBodyweight}>
          <Button
            size="sm"
            variant="ghost"
            icon="plus"
            aria-label={nameIn(props.role.label, 'Log body weight')}
            onClick={() => bwSheet()}
          >
            Log body weight
          </Button>
        </Show>
        <Button
          size="sm"
          variant="ghost"
          icon="pencil"
          aria-label={nameIn(props.role.label, 'Change exercise')}
          onClick={() => props.onChange()}
        >
          Change exercise
        </Button>
        <Show when={props.result.isOverridden}>
          <Button
            size="sm"
            variant="ghost"
            aria-label={nameIn(props.role.label, 'Use default exercise')}
            onClick={() => props.onDefault()}
          >
            Use default exercise
          </Button>
        </Show>
      </div>
    </div>
  )
}
