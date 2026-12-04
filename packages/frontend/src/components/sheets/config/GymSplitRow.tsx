/** @jsxImportSource @solidjs/web */
/* ============================ per gym (#988) ============================ */
// Numbers kept per gym for one exercise (lib/gym-split.ts): the same cable row is 15 kg at one gym
// and 10 at the other. Per exercise, not per plan, so it writes straight to S.exGym like the
// weight unit. Only with gyms set up (Settings → Equipment): without one there is nothing to split
// by. The brand is for the gym the numbers are read for now (the running session's).
// migration-plan.md, B7 (was GymSplitRow.tsx).
import { createMemo, createSignal, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { gymsOf, gymLabel } from '../../../lib/gym-inventory.ts'
import { isGymSplit, brandAt, withExGym, currentGymId, cleanBrand, BRAND_MAX } from '../../../lib/gym-split.ts'
import Toggle from '../../ui/Switch.solid.tsx'
import { Row } from '../../ui/list.solid.tsx'
import { TextField } from '../../ui/fields.solid.tsx'
import { type Ex, update } from '../shared/store.ts'

export default function GymSplitRow(props: { ex: Ex }) {
  const st = useStore.select((s) => s.S)
  const gyms = createMemo(() => gymsOf(st()))
  const gymId = createMemo(() => currentGymId(st()))
  const gym = createMemo(() => gyms().find((g) => g.id === gymId()) || null)
  const on = createMemo(() => isGymSplit(st(), props.ex.id))
  const saved = createMemo(() => brandAt(st(), props.ex.id, gymId()))
  // What is typed, back to the saved brand whenever it or the gym changes.
  const [brand, setBrand] = createSignal(() => (gymId(), saved()))
  const commit = () => {
    const b = cleanBrand(brand())
    const id = gymId()
    if (b !== saved())
      update((s) => {
        s.exGym = withExGym(s.exGym, props.ex.id, { brand: b, gymId: id })
      })
  }
  return (
    <Show when={gyms().length > 0}>
      <h4 class="sec">Per gym</h4>
      <div class="sect-b" style={{ 'margin-bottom': '8px' }}>
        <Row
          icon="mapPin"
          iconTint="var(--indigo)"
          title="Separate numbers per gym"
          subtitle="Last time and the next weight come from this gym only."
        >
          <Toggle
            checked={on()}
            aria-label="Separate numbers per gym"
            onChange={(v) =>
              update((s) => {
                s.exGym = withExGym(s.exGym, props.ex.id, { split: v })
              })
            }
          />
        </Row>
        <Show when={on() ? gym() : null}>
          {(g) => (
            <div class="lrow gym-brand-row">
              <span class="lrow-m">
                <label class="lrow-t" for={'gym-brand-' + props.ex.id}>
                  {`Brand at ${gymLabel(g())}`}
                </label>
                <TextField
                  id={'gym-brand-' + props.ex.id}
                  value={brand()}
                  maxlength={BRAND_MAX}
                  placeholder="Life Fitness, Technogym… (optional)"
                  onInput={(e) => setBrand(e.currentTarget.value)}
                  onBlur={commit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                />
              </span>
            </div>
          )}
        </Show>
      </div>
      <div class="small dim" style={{ 'margin-bottom': '18px' }}>
        {on()
          ? 'Same brand at another gym? It shares these numbers. Records and Stats still count every gym.'
          : 'For machines and cables that feel different from gym to gym. Free weights rarely need it.'}
      </div>
    </Show>
  )
}
