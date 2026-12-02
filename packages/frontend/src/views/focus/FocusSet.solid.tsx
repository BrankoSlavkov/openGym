/** @jsxImportSource @solidjs/web */
// The set on screen in the Solid Focus view: its numbers, drops and bursts, bands and effort.
import { createMemo, Show } from 'solid-js'
import { setBandsOf, toggleSetBand, usesBands } from '../../lib/bands.ts'
import { isOn } from '../../lib/modules.ts'
import { isClusterSet, isWarmupRow, setDropAt } from '../../lib/workout-model.ts'
import { effortPickerSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'
import { setBurstReps } from './focus-sets.ts'
import { BandChips, CardioEffortChip } from './react-focus-parts.ts'
import SetExtras from './SetExtras.solid.tsx'
import SetFields from './SetFields.solid.tsx'
import SideFields from './SideFields.solid.tsx'

function EffortButton(props: { f: Focus }) {
  const f = props.f
  return (
    <Show when={f.mode() === 'reps' ? f.effortCell() : null}>
      {(cell) => (
        <button
          {...sx(['effcell', cell().value == null && 'is-empty'], x.effort)}
          style={
            cell().tint
              ? {
                  color: cell().tint ?? undefined,
                  'border-color': cell().tint ?? undefined,
                  background: `color-mix(in srgb, ${cell().tint} 20%, var(--surface-2))`,
                }
              : undefined
          }
          aria-label={cell().label}
          disabled={f.readOnly()}
          onClick={() => f.act().rateEffort(f.effort(), effortPickerSheet)}
        >
          {cell().text}
        </button>
      )}
    </Show>
  )
}

export default function FocusSet(props: { f: Focus }) {
  const f = props.f
  const bands = createMemo(() => f.mode() === 'reps' && usesBands(f.S(), f.entry().id, f.entry().target))
  const cardioEffort = createMemo(() => f.mode() === 'cardio' && isOn(f.S(), 'effort') && !isWarmupRow(f.set()))
  return (
    <div
      data-testid="focus-set"
      data-tour="set"
      class={'focus-set' + (f.done() ? ' complete' : '') + (f.locked() ? ' locked' : '')}
    >
      <Show when={f.sided()} fallback={<SetFields f={f} />}>
        <div {...sx(null, x.sides)}>
          <SideFields f={f} side="L" />
          <SideFields f={f} side="R" />
        </div>
      </Show>
      <SetExtras
        f={f}
        of={f.set()}
        cluster={isClusterSet(f.set())}
        disabled={f.readOnly()}
        onDrop={(index, drop) => f.changeSet((row) => setDropAt(row, index, drop))}
        onBurst={(index, reps) => f.changeSet((row) => setBurstReps(row, index, reps))}
      />
      {/* The bands this set is done with, as on the list (beta 11-08: missing here). */}
      <Show when={bands()}>
        <ReactIsland
          component={BandChips}
          props={{
            className: sx('focus-bands', x.bands).class,
            value: setBandsOf(f.set()),
            label: `Bands for set ${f.setIdx() + 1}`,
            onToggle: (id) => {
              if (!f.locked()) f.changeSet((row) => toggleSetBand(row, id) ?? row)
            },
          }}
        />
      </Show>
      <EffortButton f={f} />
      {/* Cardio: how hard it felt, on the card (Q5). Rated after the fact too, so a done set
          still takes it; only a set further down the list waits its turn. */}
      <Show when={cardioEffort()}>
        <div {...sx('focus-cardio-eff', x.cardioEff)}>
          <ReactIsland
            component={CardioEffortChip}
            props={{
              className: sx(null, x.cardioEffChip).class,
              value: f.set().rpe ?? null,
              disabled: f.locked(),
              onOpen: () => f.act().rateCardio(effortPickerSheet),
            }}
          />
        </div>
      </Show>
    </div>
  )
}
