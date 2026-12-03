/** @jsxImportSource @solidjs/web */
// Make or edit one of your own skill ladders: a name and the rungs, easiest first. In Solid
// (migration-plan.md, E1; was LadderEditor in Ladders.tsx).
import { createSignal, For, Show, untrack } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { said } from '../../lib/a11y-name.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exOr } from '../../lib/exercises.ts'
import { NAME_MAX, STEPS_MAX, type LadderDef } from '../../lib/ladders.ts'
import type { ExerciseId } from '../../lib/domain-types.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Ladders.styles.ts'
import Icon from '../Icon.solid.tsx'
import { Button, TextField } from '../ui.solid.ts'
import { confirmSheet } from '../sheets/ConfirmSheet.solid.tsx'
import { exercisePicker } from '../sheets/solid-sheets-lazy.ts'
import { addRung, deleteOwnLadder, moveRung, saveOwnLadder } from './ladders-core.ts'

export default function LadderEditor(props: { ladder: LadderDef | null; close: () => void }) {
  // The ladder being edited is the one the sheet opened for.
  const ladder = untrack(() => props.ladder)
  let nameEl: HTMLInputElement | undefined
  const [steps, setSteps] = createSignal<ExerciseId[]>(ladder?.steps || [])
  const add = () =>
    exercisePicker((ex: { id: ExerciseId }) => setSteps((list) => addRung(list, ex.id)), { title: 'Add a rung' })
  const save = () => {
    const name = (nameEl?.value || '').trim() || 'My ladder'
    if (!saveOwnLadder(ladder?.id, name, steps())) {
      useUI.getState().toast('A ladder needs at least two rungs.')
      return
    }
    props.close()
    useUI.getState().toast(`Saved “${name}”.`)
  }
  const remove = () =>
    ladder &&
    confirmSheet({
      title: `Delete “${ladder.name}”?`,
      message: 'The exercises and your history stay. Only the ladder goes.',
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        deleteOwnLadder(ladder.id)
        props.close()
      },
    })
  const said_ = (id: ExerciseId) => said(exerciseNameText(exOr(id)))
  return (
    <div class="ladder-edit">
      <h3>{ladder ? 'Edit ladder' : 'New ladder'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Easiest first. The Skill ladder rule moves you one rung up when every set hits the top.
      </div>
      <TextField
        ref={(el) => (nameEl = el)}
        value={ladder?.name || ''}
        placeholder="Ladder name"
        maxlength={NAME_MAX}
        aria-label="Ladder name"
      />
      <ol class="list ladder-edit-list" style={{ 'margin-top': '12px' }}>
        <For each={steps()}>
          {(id, i) => (
            <li class="item">
              <span {...sx('ladder-num', styles.ladderNum)} aria-hidden="true">
                {i() + 1}
              </span>
              <span class="grow tt">{exerciseNameFor(exOr(id))}</span>
              <button
                type="button"
                class="iconbtn"
                aria-label={`Move ${said_(id)} up`}
                disabled={i() === 0}
                onClick={() => setSteps((list) => moveRung(list, i(), -1))}
              >
                <Icon name="chevronUp" />
              </button>
              <button
                type="button"
                class="iconbtn"
                aria-label={`Move ${said_(id)} down`}
                disabled={i() === steps().length - 1}
                onClick={() => setSteps((list) => moveRung(list, i(), 1))}
              >
                <Icon name="chevronDown" />
              </button>
              <button
                type="button"
                class="iconbtn"
                aria-label={`Remove ${said_(id)}`}
                onClick={() => setSteps((list) => list.filter((x) => x !== id))}
              >
                <Icon name="xmark" />
              </button>
            </li>
          )}
        </For>
      </ol>
      <Show when={steps().length < STEPS_MAX}>
        <Button variant="tinted" icon="plus" onClick={add}>
          Add a rung
        </Button>
      </Show>
      <div style={{ height: '12px' }} />
      <Button variant="primary" disabled={steps().length < 2} onClick={save}>
        Save
      </Button>
      <Show when={ladder}>
        <div style={{ height: '8px' }} />
        <Button variant="ghost" class="danger" onClick={remove}>
          Delete ladder
        </Button>
      </Show>
    </div>
  )
}
