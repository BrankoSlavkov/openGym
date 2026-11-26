/** @jsxImportSource @solidjs/web */
// The top of the picker's list view (Solid, migration-plan.md B6): what a swap replaces, the gym the
// swap's list is filtered for (#674), the search with its live count, and which gym the list shows.
import { createMemo, Show } from 'solid-js'
import { exCount, fmtNum } from '../../../lib/format.ts'
import { exerciseNameFor } from '../../../lib/exercise-name.ts'
import { createSheetKeyboard } from '../../../primitives/create-sheet-keyboard.ts'
import Icon from '../../Icon.solid.tsx'
import ExerciseViewToggle from '../../ExerciseViewToggle.solid.tsx'
import { SelectRow } from '../../ui.solid.ts'
import type { Picker } from './create-picker.solid.ts'

function GymChoice(props: { p: Picker }) {
  const p = props.p
  const profiles = () => p.st().equipProfiles || []
  const options = createMemo(() => [
    { value: '', label: 'All equipment' },
    ...profiles().map((g) => ({ value: g.id, label: g.name })),
  ])
  const value = () => {
    const pr = p.profile()
    return pr && profiles().some((g) => g.id === pr.id) ? pr.id : ''
  }
  return (
    <div class="sect-b" style={{ 'margin-bottom': '12px' }}>
      <SelectRow icon="house" title="Gym" value={value()} options={options()} onChange={(id) => p.setGym(id)} />
      <p class="small dim" style={{ margin: '6px 4px 0' }}>
        Just for this list. Your gym in Settings stays put.
      </p>
    </div>
  )
}

export default function PickerTop(props: { p: Picker }) {
  const p = props.p
  const hasGyms = () => !!p.like && (p.st().equipProfiles || []).length > 0
  let search: HTMLInputElement | undefined
  const onSearchFocus = createSheetKeyboard(() => search)
  return (
    <>
      <Show when={p.likeEx()}>
        {(ex) => (
          <p class="small dim" style={{ margin: '0 0 12px' }}>
            {`Replacing ${exerciseNameFor(ex())}`}
          </p>
        )}
      </Show>
      <Show when={hasGyms()}>
        <GymChoice p={p} />
      </Show>
      {/* .picker-search is what index.css keys the keyboard-aware sheet layout on: the sheet
        lifts above the keys and the search stays put while the list scrolls under it. */}
      <div class="picker-search">
        <div class="search-row">
          <div class={['search', { 'has-count': p.narrowed(), 'has-clear': !!p.q() }]}>
            <svg viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={(n) => (search = n)}
              class="input"
              placeholder={`Search ${p.all().length} exercises…`}
              value={p.q()}
              onFocus={onSearchFocus}
              onInput={(e) => p.setQuery(e.currentTarget.value)}
            />
            <Show when={p.narrowed()}>
              <span class="search-count" role="status" aria-label={exCount(p.list().length)}>
                {fmtNum(p.list().length)}
              </span>
            </Show>
            <Show when={p.q()}>
              <button class="clear" onClick={() => p.setQuery('')} aria-label="Clear">
                <Icon name="xmark" />
              </button>
            </Show>
          </div>
          <ExerciseViewToggle />
        </div>
      </div>
      <Show when={!hasGyms() && p.profile()}>
        {(pr) => (
          <div class="small dim row" style={{ margin: '8px 0 2px', gap: '6px', 'align-items': 'center' }}>
            <Icon name="kettlebell" style={{ 'font-size': 'var(--fs-footnote)' }} />
            {p.showAll() ? 'Showing all equipment' : `Showing what you have in "${pr().name}"`}
            <button
              class="chip nocap"
              style={{ 'margin-inline-start': 'auto', padding: '3px 10px', 'font-size': 'var(--fs-caption)' }}
              onClick={() => p.toggleShowAll()}
            >
              {p.showAll() ? `Filter by "${pr().name}"` : 'Show all equipment'}
            </button>
          </div>
        )}
      </Show>
    </>
  )
}
