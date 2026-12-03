/** @jsxImportSource @solidjs/web */
// The band chips under a set or a plan slot (lib/bands.ts), in Solid (migration-plan.md, E1; the
// React BandChips in Bands.tsx stay for the React workout until E3). One chip per band, a tap picks
// or unpicks it; without any bands yet, one chip that opens the editor (BandsSheet.solid.tsx).
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { bandsOf } from '../lib/bands.ts'
import Icon from './Icon.solid.tsx'
import { bandsSheet } from './sheets/solid-sheets-lazy.ts'

export function BandChips(props: {
  value: readonly string[] | null | undefined
  onToggle: (id: string) => void
  class?: string
  label?: string
}) {
  const list = useStore.select((s) => s.S.bands)
  const bands = createMemo(() => bandsOf({ bands: list() }))
  const picked = createMemo(() => new Set(props.value || []))
  return (
    <Show
      when={bands().length}
      fallback={
        <div class={'bandchips ' + (props.class ?? '')}>
          <button type="button" class="chip add" onClick={() => bandsSheet()}>
            <Icon name="plus" />
            Add your bands
          </button>
        </div>
      }
    >
      <div class={'bandchips ' + (props.class ?? '')} role="group" aria-label={props.label || 'Bands'}>
        <For each={bands()} keyed={(b) => b.id}>
          {(b) => (
            <button
              type="button"
              class={['chip band nocap', { 'on-band': picked().has(b().id) }]}
              style={{ '--band': b().color }}
              aria-pressed={picked().has(b().id) ? 'true' : 'false'}
              onClick={() => props.onToggle(b().id)}
            >
              <span class="banddot" aria-hidden="true" />
              {b().name}
              <Show when={b().level}>{(lvl) => <span class="band-lvl">{lvl()}</span>}</Show>
            </button>
          )}
        </For>
      </div>
    </Show>
  )
}
