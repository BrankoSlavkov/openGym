/** @jsxImportSource @solidjs/web */
// Explore muscles, in Solid (migration-plan.md, S8; was Muscles.tsx). `?m=<muscle>` opens on that
// muscle (Stats' untrained muscles), and back goes where it came from. The explorer itself is still
// React, drawn through an island.
import { createMemo, For } from 'solid-js'
import { MUSCLES } from '../lib/muscles.ts'
import { nav } from '../lib/nav.ts'
import { locationStateString } from '../router/location-state.ts'
import { useAppLocation, useSearchParam } from '../router/solid-location.solid.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import Icon from '../components/Icon.solid.tsx'
import { addToRoutineSheet } from '../components/sheets/AddToRoutineSheet.solid.tsx'
import { MuscleExplorer, exerciseDetailSheet, sessionBuilderSheet } from '../shell/react-parts.ts'

export default function Muscles() {
  const loc = useAppLocation()
  const m = useSearchParam('m')
  const initial = createMemo(() => {
    const v = m()
    return v && MUSCLES.includes(v) ? v : null
  })
  const back = createMemo(() => (locationStateString(loc(), 'from') === '/stats' ? '/stats' : '/library'))
  return (
    <>
      <div class="hdr">
        <button
          class="iconbtn"
          data-back={back()}
          onClick={() => nav(back())}
          aria-label={back() === '/stats' ? 'Stats' : 'Exercises'}
        >
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1>Explore muscles</h1>
          <div class="sub">Choose a muscle to see exercises that train it, or build a session from it.</div>
        </div>
      </div>
      {/* Keyed on the muscle it opens on: a new `?m=` starts the explorer afresh (React's key). */}
      <For each={[initial() ?? '']}>
        {() => (
          <ReactIsland
            component={MuscleExplorer}
            props={{
              initial: initial(),
              onDetail: exerciseDetailSheet,
              onPlan: addToRoutineSheet,
              onBuild: sessionBuilderSheet,
            }}
          />
        )}
      </For>
    </>
  )
}
