/** @jsxImportSource @solidjs/web */
// Your bars (Settings > Equipment, and the plate-loading editor): one weight per bar type for the
// profile's unit (S.barDefaults, lib/bar.ts), for every exercise of that type without a bar of its
// own. A short 15 kg olympic bar is set here once instead of on every lift. Logged weights stay
// totals, so history keeps its meaning; only the plate math and the drop steps move.
// (migration-plan.md, B1; was BarDefaultsSheet.tsx.)
import { createMemo, For, Show } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import {
  barTypeWeight,
  ownBarDefault,
  barPicks,
  withBarDefault,
  withStandardBars,
  defaultBarWeight,
  BAR_TYPES,
} from '../../lib/bar.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Stepper from '../Stepper.solid.tsx'
import Button from '../Button.solid.tsx'
import GymOfList from './shared/GymOfList.solid.tsx'
import ListUnitSwitch, { createListUnit } from './shared/list-unit.solid.tsx'
import { update } from './shared/store.ts'

const name = (eq: string) => eq.charAt(0).toLocaleUpperCase() + eq.slice(1)

function BarRow(props: { eq: string; list: ReturnType<typeof createListUnit> }) {
  const unit = () => props.list.unit()
  const w = createMemo(() => barTypeWeight(props.list.st(), props.eq))
  const picks = createMemo(() =>
    [...new Set([defaultBarWeight(props.eq, unit()), ...barPicks(unit())])].filter((p): p is number => p != null),
  )
  const set = (v: number | null) =>
    update((s) => {
      s.barDefaults = withBarDefault({ unit: unit(), barDefaults: s.barDefaults }, props.eq, v)
    })
  return (
    <div style={{ 'margin-bottom': '12px' }}>
      <div class="row cfgrow" style={{ 'margin-bottom': '6px' }}>
        <Stepper
          label={name(props.eq) + ' (' + unit() + ')'}
          value={w()}
          step={unit() === 'lb' ? 5 : 2.5}
          onChange={(v) => set(v)}
        />
      </div>
      <div class="chips" style={{ 'flex-wrap': 'wrap', overflow: 'visible', 'touch-action': 'auto' }}>
        <For each={picks()} keyed={false}>
          {(p) => (
            <button
              class={['chip nocap', { on: w() === p() }]}
              aria-pressed={w() === p() ? 'true' : 'false'}
              aria-label={nameIn(name(props.eq), fmtNum(p()) + ' ' + unit())}
              onClick={() => set(p())}
            >
              {fmtNum(p()) + ' ' + unit()}
            </button>
          )}
        </For>
      </div>
    </div>
  )
}

function BarDefaultsSheet(props: { close: () => void }) {
  const list = createListUnit()
  const any = createMemo(() => BAR_TYPES.some((eq) => ownBarDefault(list.st(), eq) !== null))
  const backToStandard = () =>
    update((s) => {
      s.barDefaults = withStandardBars({ unit: list.unit(), barDefaults: s.barDefaults })
      if (!Object.keys(s.barDefaults || {}).length) delete s.barDefaults
    })
  return (
    <>
      <h3>Your bars</h3>
      <GymOfList kind="barDefaults" />
      <ListUnitSwitch list={list} />
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        What the bars at your gym weigh. Every exercise with that bar counts plates from it, unless you gave the
        exercise its own. Logged weights stay totals.
      </div>
      <For each={BAR_TYPES}>{(eq) => <BarRow eq={eq} list={list} />}</For>
      <div class="small dim" style={{ margin: '4px 0 14px' }}>
        {`Most lifts in the library use “${name('barbell')}”, a few use “${name('olympic barbell')}”. A short bar for all of them means setting both.`}
      </div>
      <Show when={any()}>
        <Button onClick={backToStandard} style={{ 'margin-bottom': '8px' }}>
          Back to the standard bars
        </Button>
      </Show>
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const barDefaultsSheet = () => openSolidSheet((close) => <BarDefaultsSheet close={close} />)
