/** @jsxImportSource @solidjs/web */
// The muscle explorer's results once a muscle is chosen (Solid, migration-plan.md C2): the title and
// Clear selection, the search, the body-part and equipment chips, and the list a page at a time.
import { For, Show } from 'solid-js'
import { BODYPARTS } from '../../lib/exercises.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import type { Exercise } from '../../lib/domain-types.ts'
import { useStore } from '../../store/useStore.ts'
import { FAV, termsTitle } from '../muscle-explorer-model.ts'
import ShowMore from '../exercise-list/ShowMore.solid.tsx'
import ExerciseSearch from '../exercise-list/ExerciseSearch.solid.tsx'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import ExplorerRow from './ExplorerRow.solid.tsx'
import type { Explorer } from './create-explorer.solid.ts'

export default function ExplorerResults(props: {
  x: Explorer
  onChoose: (ex: Exercise) => void
  onPlan?: (ex: Exercise) => void
  picking: boolean
  pickIcon: string
}) {
  const x = props.x
  const cards = useStore.select((s) => s.S.exerciseView === 'cards')
  return (
    <>
      <div class="row between" style={{ margin: '2px 0 10px' }}>
        <h4 class="sec" style={{ margin: '0' }}>
          {termsTitle(x.terms(), x.match())}
        </h4>
        <Button size="sm" variant="ghost" onClick={() => x.clearAll()}>
          Clear selection
        </Button>
      </div>
      <ExerciseSearch
        query={x.q()}
        onQuery={(v) => x.setQuery(v)}
        narrowed={x.narrowed()}
        count={x.exercises().length}
      />
      {/* Changing body part keeps the equipment filter (issue #71, same rule as Library): the eqOn
          fallback drops it only for this view if the new body part has nothing under it, without
          forgetting the choice. "All" clears it, since it spans every body part. */}
      <div class="chips" style={{ 'margin-bottom': x.list().eqOpts.length > 1 ? '8px' : '12px' }}>
        <Show when={x.hasFavs()}>
          <button class={['chip', { on: x.favOn() }]} onClick={() => x.setBp(FAV, true)}>
            <Icon name="starFill" class="fav-star" />
            Favourites ({x.favHere()})
          </button>
        </Show>
        {/* "Body part: Shoulders" for a screen reader: the muscle groups above have a Shoulders too (P4). */}
        <button
          class={['chip nocap', { on: !x.bp() }]}
          aria-label={nameIn('Body part', 'All')}
          onClick={() => x.setBp('', true)}
        >
          All
        </button>
        <For each={BODYPARTS}>
          {(b) => (
            <button
              class={['chip', { on: x.bp() === b }]}
              aria-label={nameIn('Body part', b)}
              onClick={() => x.setBp(b, false)}
            >
              {b}
            </button>
          )}
        </For>
      </div>
      <Show when={x.list().eqOpts.length > 1}>
        <div class="chips" style={{ 'margin-bottom': '12px' }}>
          <button class={['chip nocap', { on: !x.list().eqOn }]} onClick={() => x.setEq('')}>
            Any equipment
          </button>
          <For each={x.list().eqOpts}>
            {(e) => (
              <button class={['chip', { on: x.list().eqOn === e }]} onClick={() => x.setEq(e)}>
                {e}
              </button>
            )}
          </For>
        </div>
      </Show>
      <div class={['list', { 'ex-grid': cards() }]}>
        <For each={x.page()}>
          {(e) => (
            <ExplorerRow
              ex={e}
              lit={x.lit()}
              onChoose={props.onChoose}
              onPlan={props.onPlan}
              picking={props.picking}
              pickIcon={props.pickIcon}
            />
          )}
        </For>
        <Show when={x.exercises().length === 0}>
          <div class="empty">
            <div class="ico">
              <Icon name="magnifier" />
            </div>
            No match
          </div>
        </Show>
      </div>
      <Show when={x.exercises().length > x.shown()}>
        <ShowMore onMore={() => x.more()} />
      </Show>
    </>
  )
}
