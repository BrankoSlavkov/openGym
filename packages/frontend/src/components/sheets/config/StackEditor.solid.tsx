/** @jsxImportSource @solidjs/web */
// A machine's own weight stack (issue #688, lib/dumbbells.ts), in Solid (migration-plan.md, B3): the
// weights its pin really selects, for this exercise everywhere. With a list, progression, deloads,
// warm-ups, drops and the + and − buttons land on these instead of on the increment, like the
// dumbbell list (#376). Tap a weight to take it off, the field adds one, and the quick fill writes an
// even stack to edit from. The React one (StackEditor.tsx) stays for the exercise detail and config
// sheets; the steps are in weight-list-core.ts.
import { createMemo, createSignal, For, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { exView } from '../../../lib/ex-unit.ts'
import { fmtPlate } from '../../../lib/format.ts'
import { nameIn } from '../../../lib/a11y-name.ts'
import { stackOf } from '../../../lib/dumbbells.ts'
import type { WeightUnit } from '../../../lib/domain-types.ts'
import Icon from '../../Icon.solid.tsx'
import Button from '../../Button.solid.tsx'
import NumberField from '../../ui/NumberField.solid.tsx'
import GymOfList from '../shared/GymOfList.solid.tsx'
import type { Ex } from '../shared/store.ts'
import WeightListPaste from './WeightListPaste.solid.tsx'
import { fillStack, saveStack, typedWeight } from './weight-list-core.ts'

const rowStyle = { gap: '8px', 'margin-bottom': '8px' }

export default function StackEditor(props: { ex: Ex }) {
  // Listed in the exercise's own unit (#657), and kept in it: the stack carries its unit.
  const live = useStore.select((s) => s.S)
  const st = createMemo(() => exView(live(), props.ex.id))
  const unit = createMemo<WeightUnit>(() => (st().unit === 'lb' ? 'lb' : 'kg'))
  const list = createMemo(() => stackOf(st(), props.ex.id))
  const [draft, setDraft] = createSignal<number | null>(null)
  const [first, setFirst] = createSignal<number | null>(null)
  const [step, setStep] = createSignal<number | null>(null)
  const [count, setCount] = createSignal<number | null>(null)
  const save = (ws: number[]) => saveStack(props.ex.id, unit(), ws)
  const add = () => {
    const w = typedWeight(draft())
    if (!w) return
    save([...list(), w])
    setDraft(null)
  }
  // The quick fill stays after the first block (#926): a stack with a second, finer run on top
  // (LifeFitness and friends) is two fills, the second one added to the first.
  const fill = () => {
    if (fillStack(first(), step(), count(), list(), save) === 'more') {
      setFirst(null)
      setStep(null)
      setCount(null)
    }
  }
  return (
    <>
      <GymOfList kind="stackWeights" exId={props.ex.id} />
      <div class="small dim" style={{ 'margin-bottom': '10px' }}>
        The weights this machine really has, odd steps and all. Progression, deloads, warm-ups and the + and − buttons
        land only on these.
      </div>
      <Show
        when={list().length > 0}
        fallback={
          <div class="small dim" style={{ 'margin-bottom': '12px' }}>
            No list yet, so this exercise steps by its increment as usual.
          </div>
        }
      >
        <div
          class="chips"
          style={{ 'flex-wrap': 'wrap', overflow: 'visible', 'touch-action': 'auto', 'margin-bottom': '12px' }}
        >
          <For each={list()}>
            {(w) => (
              <button
                class="chip on nocap"
                aria-label={`Remove ${fmtPlate(w) + ' ' + unit()}`}
                onClick={() => save(list().filter((x) => x !== w))}
              >
                {fmtPlate(w)} <Icon name="xmark" />
              </button>
            )}
          </For>
        </div>
      </Show>
      <div class="row" style={rowStyle}>
        {/* Named with their section for a screen reader (P4): the same sheet has a Weight and a
          Step field for progression and for the 1RM, and they would all be called the same. */}
        <NumberField
          class="input"
          decimal
          value={draft() ?? ''}
          onChange={(v) => setDraft(v)}
          aria-label={nameIn('Weight stack', `Weight (${unit()})`)}
          placeholder={`Weight (${unit()})`}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add()
          }}
        />
        <Button
          icon="plus"
          aria-label={nameIn('Weight stack', 'Add')}
          onClick={add}
          style={{ flex: '0 0 auto', width: 'auto' }}
        >
          Add
        </Button>
      </div>
      <WeightListPaste unit={unit()} onAdd={(ws) => save([...list(), ...ws])} />
      {/* An evenly spaced stack in three numbers, to fix the odd ones on after; with a list already
        there, the same three numbers add a run on top of it. */}
      <Show when={list().length > 0}>
        <div class="small dim" style={{ margin: '6px 0 8px' }}>
          Add an even run on top:
        </div>
      </Show>
      <div class="row" style={rowStyle}>
        <NumberField
          class="input"
          decimal
          value={first() ?? ''}
          onChange={(v) => setFirst(v)}
          aria-label={nameIn('Weight stack', `First (${unit()})`)}
          placeholder={`First (${unit()})`}
        />
        <NumberField
          class="input"
          decimal
          value={step() ?? ''}
          onChange={(v) => setStep(v)}
          aria-label={nameIn('Weight stack', `Step (${unit()})`)}
          placeholder={`Step (${unit()})`}
        />
      </div>
      <div class="row" style={rowStyle}>
        <NumberField
          class="input"
          value={count() ?? ''}
          onChange={(v) => setCount(v)}
          aria-label="How many"
          placeholder="How many"
        />
        <Button onClick={fill} style={{ flex: '0 0 auto', width: 'auto' }}>
          {list().length ? 'Add these' : 'Fill in'}
        </Button>
      </div>
      <Show when={list().length > 0}>
        <Button variant="danger" onClick={() => save([])} style={{ 'margin-bottom': '8px' }}>
          Clear the list
        </Button>
      </Show>
      <div style={{ height: '10px' }} />
    </>
  )
}
