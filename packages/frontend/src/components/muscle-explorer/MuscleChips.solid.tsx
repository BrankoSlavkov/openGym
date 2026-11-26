/** @jsxImportSource @solidjs/web */
// The muscle explorer's chips (Solid, migration-plan.md C2): the muscle groups, then the muscles of
// the open group (or all of them) with how many exercises train each.
import { createMemo, For, Show } from 'solid-js'
import { MUSCLES, MUSCLE_NAME } from '../../lib/muscles.ts'
import { MUSCLE_GROUPS, type MuscleGroup } from '../../lib/muscle-filter.ts'
import { groupChipOn } from '../muscle-explorer-model.ts'
import Icon from '../Icon.solid.tsx'

export default function MuscleChips(props: {
  terms: string[]
  openGroup: string | null
  counts: Record<string, number>
  onGroup: (g: MuscleGroup) => void
  onMuscle: (m: string) => void
}) {
  const muscles = createMemo(() => MUSCLE_GROUPS.find((g) => g.id === props.openGroup)?.muscles || MUSCLES)
  return (
    <>
      <div class="chips mx-groups" style={{ 'margin-top': '10px' }} role="group" aria-label="Muscle groups">
        <For each={MUSCLE_GROUPS}>
          {(g) => {
            const single = g.muscles.length === 1
            const on = () => groupChipOn(props.terms, g)
            const open = () => props.openGroup === g.id
            return (
              <button
                class={['chip', { on: on() }]}
                aria-pressed={on() ? 'true' : 'false'}
                aria-expanded={single ? undefined : open() ? 'true' : 'false'}
                onClick={() => props.onGroup(g)}
              >
                {g.name}
                <Show when={!single}>
                  <Icon name={open() ? 'chevronUp' : 'chevronDown'} class="mx-chev" />
                </Show>
              </button>
            )
          }}
        </For>
      </div>
      <div class="chips" style={{ 'margin-top': '8px' }}>
        <For each={muscles()}>
          {(m) => {
            const on = () => props.terms.includes(m)
            return (
              <button
                class={['chip', { on: on() }]}
                aria-pressed={on() ? 'true' : 'false'}
                onClick={() => props.onMuscle(m)}
              >
                {MUSCLE_NAME[m]} <span class="dim">{props.counts[m]}</span>
              </button>
            )
          }}
        </For>
      </div>
    </>
  )
}
