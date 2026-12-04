/** @jsxImportSource @solidjs/web */
// The picker's chip strips (Solid, migration-plan.md B6): the scope (same muscle, favourites, chosen,
// all, a body part), then the exercise type and the equipment while there is a choice to make.
// Changing muscle group keeps the equipment filter: the eqOn fallback drops it for this view without
// forgetting it (issue #71). The favourites and chosen chips clear it: they cross body parts.
import { createEffect, For, Show } from 'solid-js'
import { BODYPARTS } from '../../../lib/exercises.ts'
import { MUSCLE_NAME } from '../../../lib/muscles.ts'
import { nameIn } from '../../../lib/a11y-name.ts'
import { revealChip } from '../../../lib/reveal-chip.ts'
import Icon from '../../Icon.solid.tsx'
import { SAME, type Picker } from './create-picker.solid.ts'

const chipIcon = {
  'font-size': 'var(--fs-caption)',
  display: 'inline-block',
  'margin-inline-end': '4px',
  'vertical-align': '-1px',
}

/** A strip whose chosen chip, set from code or off to the side, is pulled into view along it. */
function revealOn(active: () => string) {
  let strip: HTMLDivElement | undefined
  createEffect(active, () => {
    const chip = strip?.querySelector('.chip.on')
    if (chip) revealChip(strip, chip)
  })
  return (n: HTMLDivElement) => (strip = n)
}

function OptionStrip(props: {
  opts: string[]
  on: string
  anyLabel: string
  ariaName?: string
  margin: string
  onPick: (v: string) => void
}) {
  const ref = revealOn(() => props.on)
  return (
    <div class="chips" ref={ref} style={{ 'margin-bottom': props.margin }}>
      <button class={['chip nocap', { on: !props.on }]} onClick={() => props.onPick('')}>
        {props.anyLabel}
      </button>
      <For each={props.opts}>
        {(x) => (
          <button
            class={['chip', { on: props.on === x }]}
            aria-label={props.ariaName ? nameIn(props.ariaName, x) : undefined}
            onClick={() => props.onPick(x)}
          >
            {x}
          </button>
        )}
      </For>
    </div>
  )
}

export default function PickerChips(props: { p: Picker }) {
  const p = props.p
  const ref = revealOn(p.bp)
  const extra = () => p.eqOpts().length > 1 || p.catOpts().length > 1
  return (
    <>
      <div class="chips" ref={ref} style={{ margin: extra() ? '10px 0 6px' : '10px 0' }}>
        <Show when={p.likeTg()}>
          {(tg) => (
            <button class={['chip nocap', { on: p.bp() === SAME }]} onClick={() => p.setScope(SAME)}>
              <Icon name="figureStrength" style={chipIcon} />
              {`Same muscle: ${MUSCLE_NAME[tg()] || tg()}`}
            </button>
          )}
        </Show>
        <Show when={p.favCount() > 0}>
          <button class={['chip', { on: p.bp() === '☆' }]} onClick={() => p.setScope('☆', true)}>
            <Icon name="starFill" class="fav-star" />
            Favourites ({p.favCount()})
          </button>
        </Show>
        <Show when={p.chosenCount() > 0}>
          <button class={['chip', { on: p.bp() === '★' }]} onClick={() => p.setScope('★', true)}>
            <Icon name="starFill" style={chipIcon} />
            Chosen ({p.chosenCount()})
          </button>
        </Show>
        <button class={['chip nocap', { on: !p.bp() }]} onClick={() => p.setScope('')}>
          All
        </button>
        <For each={BODYPARTS}>
          {(b) => (
            <button class={['chip', { on: p.bp() === b }]} onClick={() => p.setScope(b)}>
              {b}
            </button>
          )}
        </For>
      </div>
      <Show when={p.catOpts().length > 1}>
        <OptionStrip
          opts={p.catOpts()}
          on={p.catOn()}
          anyLabel="Any type"
          ariaName="Exercise type"
          margin={p.eqOpts().length > 1 ? '6px' : '10px'}
          onPick={(c) => p.setCat(c)}
        />
      </Show>
      <Show when={p.eqOpts().length > 1}>
        <OptionStrip
          opts={p.eqOpts()}
          on={p.eqOn()}
          anyLabel="Any equipment"
          margin="10px"
          onPick={(e) => p.setEq(e)}
        />
      </Show>
    </>
  )
}
