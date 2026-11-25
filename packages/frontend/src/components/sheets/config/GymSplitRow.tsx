import { useEffect, useState } from 'react'
import { useStore } from '../../../store/useStore.ts'
import { gymsOf, gymLabel } from '../../../lib/gym-inventory.ts'
import { Switch, Row, TextField } from '../../ui.tsx'
import { isGymSplit, brandAt, withExGym, currentGymId, cleanBrand, BRAND_MAX } from '../../../lib/gym-split.ts'
import { type Ex, update } from '../shared/store.ts'

/* ============================ per gym (#988) ============================ */
// Numbers kept per gym for one exercise (lib/gym-split.ts): the same cable row is 15 kg at one gym
// and 10 at the other. Per exercise, not per plan, so it writes straight to S.exGym like the
// weight unit below. Only with gyms set up (Settings → Equipment): without one there is nothing
// to split by. The brand is for the gym the numbers are read for now (the running session's).
export function GymSplitRow({ ex }: { ex: Ex }) {
  const st = useStore((s) => s.S)
  const gyms = gymsOf(st)
  const gymId = currentGymId(st)
  const gym = gyms.find((g) => g.id === gymId) || null
  const on = isGymSplit(st, ex.id)
  const saved = brandAt(st, ex.id, gymId)
  const [brand, setBrand] = useState(saved)
  useEffect(() => {
    setBrand(saved)
  }, [saved, gymId])
  if (!gyms.length) return null
  const commit = () => {
    const b = cleanBrand(brand)
    if (b !== saved)
      update((s) => {
        s.exGym = withExGym(s.exGym, ex.id, { brand: b, gymId })
      })
  }
  return (
    <>
      <h4 className="sec">Per gym</h4>
      <div className="sect-b" style={{ marginBottom: 8 }}>
        <Row
          icon="mapPin"
          iconTint="var(--indigo)"
          title="Separate numbers per gym"
          subtitle="Last time and the next weight come from this gym only."
        >
          <Switch
            checked={on}
            aria-label="Separate numbers per gym"
            onChange={(v) =>
              update((s) => {
                s.exGym = withExGym(s.exGym, ex.id, { split: v })
              })
            }
          />
        </Row>
        {on && gym && (
          <div className="lrow gym-brand-row">
            <span className="lrow-m">
              <label className="lrow-t" htmlFor={'gym-brand-' + ex.id}>
                {`Brand at ${gymLabel(gym)}`}
              </label>
              <TextField
                id={'gym-brand-' + ex.id}
                value={brand}
                maxLength={BRAND_MAX}
                placeholder="Life Fitness, Technogym… (optional)"
                onChange={(e) => setBrand(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                }}
              />
            </span>
          </div>
        )}
      </div>
      <div className="small dim" style={{ marginBottom: 18 }}>
        {on
          ? 'Same brand at another gym? It shares these numbers. Records and Stats still count every gym.'
          : 'For machines and cables that feel different from gym to gym. Free weights rarely need it.'}
      </div>
    </>
  )
}
