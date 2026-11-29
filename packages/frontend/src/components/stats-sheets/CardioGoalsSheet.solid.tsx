/** @jsxImportSource @solidjs/web */
// The weekly cardio goals (1.4.5; migration-plan.md, D5a; was in CardioWeek.tsx): the list, and one
// goal at a time to add, change, move first or remove. The edits are cardio-week-core.ts.
import { createMemo, createSignal, For, Show } from 'solid-js'
import {
  CARDIO_KINDS,
  cardioGoalsOf,
  GOAL_MAX,
  GOALS_MAX,
  KIND_ICON,
  KIND_LABEL,
  shownUnit,
  STEP,
  toShown,
  unitsOf,
  withCardioGoals,
} from '../../lib/cardio-goals.ts'
import type { ValidGoal } from '../../lib/cardio-goals.ts'
import type { AppState } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { useStore } from '../../store/useStore.ts'
import Button from '../Button.solid.tsx'
import {
  amountText,
  editGoal,
  freshGoal,
  goalFirst,
  pickGoal,
  UNIT_LABEL,
  withEditedGoal,
  type GoalEdit,
} from '../cardio-week-core.ts'
import Icon from '../Icon.solid.tsx'
import Stepper from '../Stepper.solid.tsx'
import { Row, Section } from '../ui/list.solid.tsx'
import Segmented from '../ui/Segmented.solid.tsx'

function GoalEditor(props: {
  S: AppState
  goals: ValidGoal[]
  edit: GoalEdit
  setEdit: (edit: GoalEdit | null) => void
  save: (list: ValidGoal[]) => void
}) {
  const kind = () => props.edit.kind
  const unit = () => props.edit.unit
  const at = () => props.edit.at
  const u = createMemo(() => shownUnit({ kind: kind(), unit: unit(), v: 0 }, props.S))
  const pick = (k: GoalEdit['kind'], un: GoalEdit['unit']) =>
    props.setEdit(pickGoal(props.S, props.goals, props.edit, k, un))
  const done = (list: ValidGoal[]) => {
    props.save(list)
    props.setEdit(null)
  }
  const ok = () => props.edit.val > 0
  const commit = () => {
    if (ok()) done(withEditedGoal(props.S, props.goals, props.edit))
  }
  return (
    <div data-cardio-goal-edit="true">
      <h3>{at() < 0 ? 'Add a goal' : KIND_LABEL[props.goals[at()]?.kind ?? kind()]}</h3>
      <div class="small muted" style={{ 'margin-bottom': '6px' }}>
        Activity
      </div>
      <div
        class="chips rec-kinds"
        role="radiogroup"
        aria-label="Activity"
        style={{ margin: '0 0 12px', 'flex-wrap': 'wrap' }}
      >
        <For each={CARDIO_KINDS}>
          {(k) => (
            <button
              type="button"
              role="radio"
              aria-checked={kind() === k ? 'true' : 'false'}
              data-kind={k}
              class={'chip nocap ichip' + (kind() === k ? ' on' : '')}
              onClick={() => pick(k, unit())}
            >
              <Icon name={KIND_ICON[k]} />
              {KIND_LABEL[k]}
            </button>
          )}
        </For>
      </div>
      <Segmented
        value={unit()}
        onChange={(un) => pick(kind(), un)}
        options={unitsOf(kind()).map((v) => ({ value: v, label: UNIT_LABEL[v] }))}
      />
      <div style={{ height: '12px' }} />
      <Stepper
        label="Per week"
        value={props.edit.val}
        min={0}
        max={toShown(GOAL_MAX[unit()], u())}
        step={STEP[u()]}
        decimal={u() === 'km' || u() === 'mi'}
        unit={u() === 'min' ? 'min' : u() === 'n' ? 'Sessions' : u()}
        ariaLabel="Goal"
        onChange={(v) => props.setEdit({ ...props.edit, val: v })}
      />
      <div style={{ height: '16px' }} />
      <Button variant="primary" icon="check" onClick={commit} disabled={!ok()}>
        {at() < 0 ? 'Add' : 'Save'}
      </Button>
      <Show when={at() > 0}>
        <div style={{ height: '8px' }} />
        <Button icon="arrowUp" onClick={() => done(goalFirst(props.goals, at()))}>
          Show first
        </Button>
      </Show>
      <Show when={at() >= 0}>
        <div style={{ height: '8px' }} />
        <Button variant="ghost" icon="trash" onClick={() => done(props.goals.filter((_, i) => i !== at()))}>
          Remove goal
        </Button>
      </Show>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" onClick={() => props.setEdit(null)}>
        Cancel
      </Button>
    </div>
  )
}

function CardioGoals() {
  const S = useStore.select((s) => s.S)
  const goals = createMemo(() => cardioGoalsOf(S()))
  const [edit, setEdit] = createSignal<GoalEdit | null>(null)
  const save = (list: ValidGoal[]) =>
    useStore.getState().update((s) => {
      withCardioGoals(s, list)
    })
  const value = (g: ValidGoal) => {
    const u = shownUnit(g, S())
    return amountText(toShown(g.v, u), u)
  }
  return (
    <Show
      when={edit()}
      fallback={
        <div data-cardio-goals-sheet="true">
          <h3>Weekly cardio goals</h3>
          <p class="small muted" style={{ 'margin-top': '0' }}>
            150 minutes a week is the number health advice keeps repeating. Pick yours, or none.
          </p>
          <Show when={goals().length > 0} fallback={<p class="small muted">No goal yet. The card just counts.</p>}>
            <Section>
              <For each={goals()} keyed={(g) => g.kind + g.unit}>
                {(g, i) => (
                  <Row
                    icon={KIND_ICON[g().kind]}
                    title={KIND_LABEL[g().kind]}
                    value={value(g())}
                    accessory="chevron"
                    onClick={() => setEdit(editGoal(S(), g(), i()))}
                  />
                )}
              </For>
            </Section>
          </Show>
          <Show when={goals().length < GOALS_MAX}>
            <Button icon="plus" onClick={() => setEdit(freshGoal(goals()))}>
              Add a goal
            </Button>
          </Show>
          <p class="small dim" style={{ 'margin-bottom': '12px' }}>
            Cardio exercises count by their name, sport from an import by its type.
          </p>
        </div>
      }
    >
      {(e) => <GoalEditor S={S()} goals={goals()} edit={e()} setEdit={setEdit} save={save} />}
    </Show>
  )
}

export const cardioGoalsSheet = () => openSolidSheet(() => <CardioGoals />)
