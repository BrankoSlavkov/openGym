/** @jsxImportSource @solidjs/web */
// The plates you own, as pairs per size, for the profile's unit (Settings → Equipment → Plates).
// The first edit copies the standard set into S.plates[unit] and changes one count in it, so the
// list you see is always the list the set rows load from. "Back to the standard set" empties the
// unit's list again. Both are stamped (lib/plates.ts), so the last change wins a sync.
// (migration-plan.md, B3; was PlateInventorySheet.tsx.)
import { createMemo, createSignal, For, Show } from 'solid-js'
import { fmtPlate } from '../../lib/format.ts'
import {
  plateSizesFor,
  isPlateSize,
  isStandardPlate,
  withoutPlateSize,
  DEFAULT_PAIRS,
  pairsOf,
  ownsPlates,
  withPlatePairs,
  withStandardPlates,
} from '../../lib/plates.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Stepper from '../Stepper.solid.tsx'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import NumberField from '../ui/NumberField.solid.tsx'
import GymOfList from './shared/GymOfList.solid.tsx'
import ListUnitSwitch, { createListUnit } from './shared/list-unit.solid.tsx'
import { toast, update } from './shared/store.ts'

function PlateInventorySheet(props: { close: () => void }) {
  const list = createListUnit()
  const unit = list.unit
  const own = createMemo(() => ownsPlates(list.st()))
  const sizes = createMemo(() => plateSizesFor(list.st()))
  const setPairs = (w: number, n: number) =>
    update((s) => {
      s.plates = withPlatePairs({ unit: unit(), plates: s.plates }, w, n)
    })
  const reset = () =>
    update((s) => {
      s.plates = withStandardPlates({ unit: unit(), plates: s.plates })
    })
  // A size of the gym's own (#886): 3 and 4 kg plates, 0.25 kg micro plates. It joins the list
  // with a rack's worth of pairs, to count down from, and a size of its own can be taken out again.
  const [draft, setDraft] = createSignal<number | null>(null)
  const addSize = () => {
    const w = Number(draft())
    if (!isPlateSize(w)) {
      toast('Plates come in steps of 0.25. Try another size.')
      return
    }
    if (sizes().includes(w) && pairsOf(list.st(), w) > 0) {
      toast('That size is already on the list.')
      return
    }
    setPairs(w, DEFAULT_PAIRS)
    setDraft(null)
  }
  const removeSize = (w: number) =>
    update((s) => {
      s.plates = withoutPlateSize({ unit: unit(), plates: s.plates }, w)
    })
  return (
    <>
      <h3>Plates</h3>
      <GymOfList kind="plates" />
      <ListUnitSwitch list={list} />
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        Pairs of each size you own. Every set row loads from this list, so a home gym with one pair of 45s is never told
        to use two.
      </div>
      <For each={sizes()}>
        {(w) => (
          <div class="row cfgrow" style={{ 'margin-bottom': '6px', 'align-items': 'center', gap: '4px' }}>
            <Stepper
              label={fmtPlate(w) + ' ' + unit()}
              value={pairsOf(list.st(), w)}
              step={1}
              decimal={false}
              unit="pairs"
              onChange={(n) => setPairs(w, n)}
            />
            <Show when={!isStandardPlate(list.st(), w)}>
              <button
                type="button"
                class="iconbtn"
                aria-label={`Remove ${fmtPlate(w) + ' ' + unit()}`}
                onClick={() => removeSize(w)}
              >
                <Icon name="xmark" />
              </button>
            </Show>
          </div>
        )}
      </For>
      <div class="row" style={{ gap: '8px', margin: '10px 0 6px' }}>
        <NumberField
          class="input"
          decimal
          value={draft() ?? ''}
          onChange={(v) => setDraft(v)}
          aria-label={`Another size (${unit()})`}
          placeholder={`Another size (${unit()})`}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addSize()
          }}
        />
        <Button icon="plus" onClick={addSize} style={{ flex: '0 0 auto', width: 'auto' }}>
          Add
        </Button>
      </div>
      <div class="small dim" style={{ margin: '4px 0 14px' }}>
        {own()
          ? `Your own list for ${unit()}.`
          : 'The standard set, plenty of each. Change any count to make it yours.'}
      </div>
      <Show when={own()}>
        <Button onClick={reset} style={{ 'margin-bottom': '8px' }}>
          Back to the standard set
        </Button>
      </Show>
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const plateInventorySheet = () => openSolidSheet((close) => <PlateInventorySheet close={close} />)
