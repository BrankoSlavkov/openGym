import { useState } from 'react'
import { useStore } from '../../../store/useStore.ts'
import { exView } from '../../../lib/ex-unit.ts'
import { fmtPlate } from '../../../lib/format.ts'
import { nameIn } from '../../../lib/a11y-name.ts'
import Icon from '../../Icon.tsx'
import { Button, NumberField } from '../../ui.tsx'
import { cleanWeights, stackOf, withStack, stackFromStep } from '../../../lib/dumbbells.ts'
import { GymOfList } from '../shared/GymOfList.tsx'
import { type Ex, toast, update } from '../shared/store.ts'
import { WeightListPaste } from './WeightListPaste.tsx'

// A machine's own weight stack (issue #688, lib/dumbbells.ts): the weights its pin really
// selects, for this exercise everywhere. With a list, progression, deloads, warm-ups, drops and the
// + and − buttons land on these instead of on the increment, like the dumbbell list (#376). Tap a
// weight to take it off, the field adds one, and the quick fill writes an even stack to edit from.
export function StackEditor({ ex }: { ex: Ex }) {
  // Listed in the exercise's own unit (#657), and kept in it: the stack carries its unit.
  const st = exView(
    useStore((s) => s.S),
    ex.id,
  )
  const unit = st.unit === 'lb' ? 'lb' : 'kg'
  const list = stackOf(st, ex.id)
  const [draft, setDraft] = useState<number | null>(null)
  const [first, setFirst] = useState<number | null>(null)
  const [step, setStep] = useState<number | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const save = (ws: number[]) =>
    update((s) => {
      s.stackWeights = withStack({ unit, stackWeights: s.stackWeights }, ex.id, ws)
    })
  const add = () => {
    const w = cleanWeights([draft])[0]
    if (!w) {
      toast('Enter a valid weight')
      return
    }
    save([...list, w])
    setDraft(null)
  }
  // The quick fill stays after the first block (#926): a stack with a second, finer run on top
  // (LifeFitness and friends) is two fills, the second one added to the first.
  const fill = () => {
    const ws = stackFromStep(first, step, count || 10)
    if (!ws.length) {
      toast('Enter a valid weight')
      return
    }
    save(list.length ? [...list, ...ws] : ws)
    if (list.length) {
      setFirst(null)
      setStep(null)
      setCount(null)
    }
  }
  return (
    <>
      <GymOfList kind="stackWeights" exId={ex.id} />
      <div className="small dim" style={{ marginBottom: 10 }}>
        The weights this machine really has, odd steps and all. Progression, deloads, warm-ups and the + and − buttons
        land only on these.
      </div>
      {list.length > 0 ? (
        <div className="chips" style={{ flexWrap: 'wrap', overflow: 'visible', touchAction: 'auto', marginBottom: 12 }}>
          {list.map((w) => (
            <button
              key={w}
              className="chip on nocap"
              aria-label={`Remove ${fmtPlate(w) + ' ' + unit}`}
              onClick={() => save(list.filter((x) => x !== w))}
            >
              {fmtPlate(w)} <Icon name="xmark" />
            </button>
          ))}
        </div>
      ) : (
        <div className="small dim" style={{ marginBottom: 12 }}>
          No list yet, so this exercise steps by its increment as usual.
        </div>
      )}
      <div className="row" style={{ gap: 8, marginBottom: 8 }}>
        {/* Named with their section for a screen reader (P4): the same sheet has a Weight and a
          Step field for progression and for the 1RM, and they would all be called the same. */}
        <NumberField
          className="input"
          decimal
          value={draft ?? ''}
          onChange={(v) => setDraft(v)}
          aria-label={nameIn('Weight stack', `Weight (${unit})`)}
          placeholder={`Weight (${unit})`}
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
      <WeightListPaste unit={unit} onAdd={(ws) => save([...list, ...ws])} />
      {/* An evenly spaced stack in three numbers, to fix the odd ones on after; with a list already
        there, the same three numbers add a run on top of it. */}
      {list.length > 0 && (
        <div className="small dim" style={{ margin: '6px 0 8px' }}>
          Add an even run on top:
        </div>
      )}
      <>
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <NumberField
            className="input"
            decimal
            value={first ?? ''}
            onChange={setFirst}
            aria-label={nameIn('Weight stack', `First (${unit})`)}
            placeholder={`First (${unit})`}
          />
          <NumberField
            className="input"
            decimal
            value={step ?? ''}
            onChange={setStep}
            aria-label={nameIn('Weight stack', `Step (${unit})`)}
            placeholder={`Step (${unit})`}
          />
        </div>
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <NumberField
            className="input"
            value={count ?? ''}
            onChange={setCount}
            aria-label="How many"
            placeholder="How many"
          />
          <Button onClick={fill} style={{ flex: '0 0 auto', width: 'auto' }}>
            {list.length ? 'Add these' : 'Fill in'}
          </Button>
        </div>
      </>
      {list.length > 0 && (
        <Button variant="danger" onClick={() => save([])} style={{ marginBottom: 8 }}>
          Clear the list
        </Button>
      )}
      <div style={{ height: 10 }} />
    </>
  )
}
