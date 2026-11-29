/** @jsxImportSource @solidjs/web */
// The corridor the weekly weight rate is held against (#759; migration-plan.md, D5a; was in
// WeightRate.tsx): lose, gain or hold, in percent of body weight or the profile's unit.
import { createMemo, createSignal, Show } from 'solid-js'
import { rateCorridor } from '../../lib/bodyweight.ts'
import type { RateGoal } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import Button from '../Button.solid.tsx'
import NumberField from '../ui/NumberField.solid.tsx'
import Segmented from '../ui/Segmented.solid.tsx'
import { rangeText, rateText, weightRate } from '../weight-rate-core.ts'
import { styles } from '../WeightRate.styles.ts'

type Dir = RateGoal['dir']
type By = NonNullable<RateGoal['by']>

const DIRS: { value: Dir; label: string }[] = [
  { value: 'lose', label: 'Lose' },
  { value: 'gain', label: 'Gain' },
  { value: 'hold', label: 'Hold' },
]

function Field(props: { label: string; value: number; onChange: (v: number) => void; unit: string | undefined }) {
  return (
    <label class="measure-field">
      <span>{props.label}</span>
      <span class="measure-input">
        <NumberField value={props.value} onChange={(v) => props.onChange(v)} aria-label={props.label} />
        <i>{props.unit}</i>
      </span>
    </label>
  )
}

function RateGoalSheet(props: { close: () => void }) {
  const weighIns = useStore.select((s) => s.S.bodyweight)
  const profileUnit = useStore.select((s) => s.S.unit)
  const saved = useStore.select((s) => s.S.rateGoal)
  const trend = createMemo(() => {
    const rate = weightRate(weighIns())
    return rate.enough ? rateText(rate, profileUnit()) : null
  })
  // The range as the sheet opened; the fields are the sheet's own from there.
  const goal = useStore.getState().S.rateGoal
  const had = rateCorridor(goal)
  const [dir, setDir] = createSignal<Dir>(goal && had ? goal.dir : 'lose')
  const [by, setBy] = createSignal<By>(had?.by === 'w' ? 'w' : '%')
  const [lo, setLo] = createSignal(had ? Math.abs(had.dir === 'gain' ? had.min : had.max) : 0.5)
  const [hi, setHi] = createSignal(had ? Math.abs(had.dir === 'gain' ? had.max : had.min) : 1)
  const unit = () => (by() === 'w' ? profileUnit() : '%')
  const save = () => {
    const next = { dir: dir(), by: by(), lo: dir() === 'hold' ? 0 : lo() || 0, hi: hi() || 0 }
    if (!rateCorridor(next)) {
      useUI.getState().toast('Enter a range first')
      return
    }
    useStore.getState().update((s) => {
      s.rateGoal = next
    })
    props.close()
  }
  const remove = () => {
    useStore.getState().update((s) => {
      s.rateGoal = null
    })
    props.close()
  }
  return (
    <>
      <h3>Weekly rate</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        The trend through your weigh-ins of the last 3 weeks, so one salty dinner does not move it. Give it a range and
        the card tells you whether you are on pace.
      </div>
      <Show when={trend()}>
        <div class="small" style={{ 'margin-bottom': '12px' }}>
          <b>{trend()}</b>
        </div>
      </Show>
      <Segmented value={dir()} onChange={(v) => setDir(v)} options={DIRS} />
      <div style={{ height: '10px' }} />
      <Segmented
        value={by()}
        onChange={(v) => setBy(v)}
        options={[
          { value: '%', label: '% of body weight' },
          { value: 'w', label: profileUnit() },
        ]}
      />
      <div {...sx('rate-range', styles.rateRange)}>
        <Show
          when={dir() === 'hold'}
          fallback={
            <>
              <Field label="From" value={lo()} onChange={setLo} unit={unit()} />
              <Field label="To" value={hi()} onChange={setHi} unit={unit()} />
            </>
          }
        >
          <Field label="Within ±" value={hi()} onChange={setHi} unit={unit()} />
        </Show>
      </div>
      <div class="small dim" style={{ 'margin-bottom': '14px' }}>
        {rangeText(dir(), lo() || 0, hi() || 0, unit())} A cut is often 0.5 to 1 % a week, a lean bulk 0.25 to 0.5 %.
      </div>
      <Button variant="primary" onClick={save}>
        Save
      </Button>
      <Show when={rateCorridor(saved())}>
        <div style={{ height: '8px' }} />
        <Button variant="danger" onClick={remove}>
          Remove range
        </Button>
      </Show>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

export const rateGoalSheet = () => openSolidSheet((close) => <RateGoalSheet close={close} />)
