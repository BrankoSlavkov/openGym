// Resistance bands (lib/bands.js, Reddit): the chips under a set that say which bands it was done
// with, the same chips for a plan slot's starting bands, and the editor for your own bands
// (Settings → Equipment → Resistance bands; BandsSheet.solid.tsx).
import { useStore } from '../store/useStore.ts'
import { bandsOf } from '../lib/bands.ts'
import Icon from './Icon.tsx'
import { bandsSheet } from './sheets/solid-sheets-lazy.ts'

// The editor is Solid (BandsSheet.solid.tsx, migration-plan.md B3), opened from the lazy sheet chunk.
export { bandsSheet }

/**
 * One chip per band; a tap picks or unpicks it. `value` is the picked ids, `onToggle(id)` the
 * tap. Without any bands yet, one chip that opens the editor instead.
 */
interface BandChipsProps {
  value: readonly string[] | null | undefined
  onToggle: (id: string) => void
  className?: string
  label?: string
}

export function BandChips({ value, onToggle, className = '', label }: BandChipsProps) {
  const list = useStore((s) => s.S.bands)
  const bands = bandsOf({ bands: list })
  const picked = new Set(value || [])
  if (!bands.length) {
    return (
      <div className={'bandchips ' + className}>
        <button type="button" className="chip add" onClick={() => bandsSheet()}>
          <Icon name="plus" />
          Add your bands
        </button>
      </div>
    )
  }
  return (
    <div className={'bandchips ' + className} role="group" aria-label={label || 'Bands'}>
      {bands.map((b) => (
        <button
          key={b.id}
          type="button"
          className={'chip band nocap' + (picked.has(b.id) ? ' on-band' : '')}
          style={{ '--band': b.color }}
          aria-pressed={picked.has(b.id)}
          onClick={() => onToggle(b.id)}
        >
          <span className="banddot" aria-hidden="true" />
          {b.name}
          {b.level && <span className="band-lvl">{b.level}</span>}
        </button>
      ))}
    </div>
  )
}

/** "Red + Yellow" as dots, for a plan line or a summary. */
