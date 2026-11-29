/** @jsxImportSource @solidjs/web */
// The exercise library, in Solid (migration-plan.md, C2; was Library.tsx): the catalogue and your own
// exercises, searched and filtered, a page at a time. The state and the list are
// library/create-library.solid.ts; the rows are kept across keystrokes by a keyed <For>.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { EXDB } from '../lib/exercises.ts'
import { libraryOn } from '../lib/shared-library.ts'
import { isOn } from '../lib/modules.ts'
import { nav } from '../lib/nav.ts'
import type { Exercise } from '../lib/domain-types.ts'
import { tappable } from '../solid/tappable.ts'
import ShowMore from '../components/exercise-list/ShowMore.solid.tsx'
import Icon from '../components/Icon.solid.tsx'
import Button from '../components/Button.solid.tsx'
import GymHiddenLine from '../components/GymHiddenLine.solid.tsx'
import ExerciseSearch from '../components/exercise-list/ExerciseSearch.solid.tsx'
import EquipShowing from '../components/exercise-list/EquipShowing.solid.tsx'
import { customExSheet, exerciseDetailSheet } from '../components/sheets/solid-sheets-lazy.ts'
import { laddersSheet } from '../shell/react-parts.ts'
import { createLibrary } from './library/create-library.solid.ts'
import LibraryChips from './library/LibraryChips.solid.tsx'
import LibraryRow from './library/LibraryRow.solid.tsx'

export default function Library() {
  const lib = createLibrary()
  // The server's community library (views/Community.solid.tsx), where it has one.
  const community = useStore.select((s) => libraryOn(s.config, s.user) && isOn(s.S, 'community'))
  const cards = useStore.select((s) => s.S.exerciseView === 'cards')
  // Your own exercises, counted the way the list shows them (allExercises puts every custom entry in
  // front of the catalogue; deleting one removes it from customEx outright).
  const ownCount = useStore.select((s) => (s.S.customEx || []).filter((c) => c && c.id).length)
  const countLine = createMemo(() => {
    const n = ownCount()
    if (!n) return `${EXDB.length} exercises with animations`
    return n === 1
      ? `${EXDB.length} animated exercises + 1 of your own`
      : `${EXDB.length} animated exercises + ${n} of your own`
  })
  const allShown = () => lib.list().length <= lib.shown()
  return (
    <>
      <div class="hdr lib-hdr">
        <div>
          <h1>Exercises</h1>
        </div>
        <div class="row lib-hdr-btns" style={{ gap: '6px' }}>
          <Show when={community()}>
            <Button size="sm" variant="tinted" icon="globe" onClick={() => nav('/community')}>
              Community
            </Button>
          </Show>
          <Button size="sm" variant="tinted" icon="figureStrength" onClick={() => nav('/muscles')}>
            By muscle
          </Button>
          {/* Bodyweight skill chains, easiest to hardest (components/Ladders.tsx). */}
          <Button size="sm" variant="tinted" icon="stairs" onClick={() => laddersSheet()} data-ladders>
            Ladders
          </Button>
        </div>
        <div class="sub lib-count">{countLine()}</div>
      </div>
      <ExerciseSearch
        tour="lib-search"
        query={lib.q()}
        onQuery={(v) => lib.setQuery(v)}
        narrowed={lib.narrowed()}
        count={lib.list().length}
      />
      <Show when={lib.profile()}>
        {(p) => <EquipShowing name={p().name} showAll={lib.showAll()} onToggle={() => lib.toggleShowAll()} />}
      </Show>
      <LibraryChips lib={lib} />
      <div class={['list', { 'ex-grid': cards() }]}>
        <div
          class="item ex-new"
          data-tour="lib-new"
          {...tappable(() => customExSheet(null, (ex: Exercise) => exerciseDetailSheet(ex), lib.q().trim()))}
        >
          <div class="thumb thumb-x">
            <Icon name="plusCircle" />
          </div>
          <div class="grow">
            <div class="tt">Create your own exercise</div>
            <div class="ss">name + body part, and a photo or video if you like</div>
          </div>
          <Icon name="plus" class="chev" />
        </div>
        <For each={lib.page()}>{(e) => <LibraryRow ex={e} lib={lib} />}</For>
        <Show when={lib.list().length === 0 && !lib.similar().length}>
          <div class="empty">
            <div class="ico">
              <Icon name="magnifier" />
            </div>
            No match
          </div>
        </Show>
        <Show when={allShown()}>
          <GymHiddenLine count={lib.gymHidden()} profile={lib.profile()} onShowAll={() => lib.showAllEquipment()} />
        </Show>
        <Show when={lib.similar().length > 0}>
          <h4 class="sec similar-label">
            {lib.list().length ? 'Similar exercises' : 'No exact match. These come close:'}
          </h4>
        </Show>
        <For each={lib.similar()}>{(e) => <LibraryRow ex={e} lib={lib} />}</For>
      </div>
      <Show when={!allShown()}>
        <ShowMore onMore={() => lib.more()} />
      </Show>
    </>
  )
}
