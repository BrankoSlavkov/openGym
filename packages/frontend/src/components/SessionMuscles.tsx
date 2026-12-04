// The workout header map lights up as sets are ticked. A tap opens the full map.
import { Show } from 'solid-js'
import BodyMap from './BodyMap.tsx'
import { sessionMusclesSheet } from './sheets/sheets-lazy.ts'
import { createSessionLoad } from './workout-pieces/create-session-load.ts'
import { hasLoad, type SessionEntries } from './workout-pieces/session-muscles-core.ts'

/** The header button. Nothing at all until the session has a working set to show. */
export function SessionMapButton(props: { entries: SessionEntries; body?: string }) {
  const { load, levels } = createSessionLoad(() => props.entries)
  return (
    <Show when={hasLoad(load().planned)}>
      <button
        type="button"
        class="iconbtn whdr-map"
        data-session-map
        aria-label="What this session hits"
        title="What this session hits"
        onClick={() => sessionMusclesSheet()}
      >
        <BodyMap class="bm-mini bm-session" levels={levels()} body={props.body} />
      </button>
    </Show>
  )
}
