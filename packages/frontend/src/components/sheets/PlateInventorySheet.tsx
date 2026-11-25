import { useState } from 'react'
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
import Stepper from '../Stepper.tsx'
import Icon from '../Icon.tsx'
import { Button, NumberField } from '../ui.tsx'
import { GymOfList, useListUnit } from './shared/GymOfList.tsx'
import { toast, ui, update } from './shared/store.ts'

// The plates you own, as pairs per size, for the profile's unit (Settings → Equipment → Plates).
// The first edit copies the standard set into S.plates[unit] and changes one count in it, so the
// list you see is always the list the set rows load from. "Back to the standard set" empties the
// unit's list again. Both are stamped (lib/plates.ts), so the last change wins a sync.
function PlateInventorySheet({ close }: { close: () => void }) {
  const [st, unit, switcher] = useListUnit()
  const own = ownsPlates(st)
  const setPairs = (w: number, n: number) =>
    update((s) => {
      s.plates = withPlatePairs({ unit, plates: s.plates }, w, n)
    })
  const reset = () =>
    update((s) => {
      s.plates = withStandardPlates({ unit, plates: s.plates })
    })
  // A size of the gym's own (#886): 3 and 4 kg plates, 0.25 kg micro plates. It joins the list
  // with a rack's worth of pairs, to count down from, and a size of its own can be taken out again.
  const [draft, setDraft] = useState<number | null>(null)
  const sizes = plateSizesFor(st)
  const addSize = () => {
    const w = Number(draft)
    if (!isPlateSize(w)) {
      toast('Plates come in steps of 0.25. Try another size.')
      return
    }
    if (sizes.includes(w) && pairsOf(st, w) > 0) {
      toast('That size is already on the list.')
      return
    }
    setPairs(w, DEFAULT_PAIRS)
    setDraft(null)
  }
  const removeSize = (w: number) =>
    update((s) => {
      s.plates = withoutPlateSize({ unit, plates: s.plates }, w)
    })
  return (
    <>
      <h3>Plates</h3>
      <GymOfList kind="plates" />
      {switcher}
      <div className="muted small" style={{ marginBottom: 14 }}>
        Pairs of each size you own. Every set row loads from this list, so a home gym with one pair of 45s is never told
        to use two.
      </div>
      {sizes.map((w) => (
        <div className="row cfgrow" key={w} style={{ marginBottom: 6, alignItems: 'center', gap: 4 }}>
          <Stepper
            label={fmtPlate(w) + ' ' + unit}
            value={pairsOf(st, w)}
            step={1}
            decimal={false}
            unit="pairs"
            onChange={(n) => setPairs(w, n)}
          />
          {!isStandardPlate(st, w) && (
            <button
              type="button"
              className="iconbtn"
              aria-label={`Remove ${fmtPlate(w) + ' ' + unit}`}
              onClick={() => removeSize(w)}
            >
              <Icon name="xmark" />
            </button>
          )}
        </div>
      ))}
      <div className="row" style={{ gap: 8, margin: '10px 0 6px' }}>
        <NumberField
          className="input"
          decimal
          value={draft ?? ''}
          onChange={setDraft}
          aria-label={`Another size (${unit})`}
          placeholder={`Another size (${unit})`}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addSize()
          }}
        />
        <Button icon="plus" onClick={addSize} style={{ flex: '0 0 auto', width: 'auto' }}>
          Add
        </Button>
      </div>
      <div className="small dim" style={{ margin: '4px 0 14px' }}>
        {own ? `Your own list for ${unit}.` : 'The standard set, plenty of each. Change any count to make it yours.'}
      </div>
      {own && (
        <Button onClick={reset} style={{ marginBottom: 8 }}>
          Back to the standard set
        </Button>
      )}
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </>
  )
}
export const plateInventorySheet = () => ui().openSheet((close) => <PlateInventorySheet close={close} />)
