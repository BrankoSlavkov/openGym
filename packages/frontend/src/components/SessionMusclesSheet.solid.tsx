/** @jsxImportSource @solidjs/web */
// The sheet behind the workout header's body map (#670), in Solid (migration-plan.md, E1; the React
// one is in SessionMuscles.tsx): the full map and done/planned sets per muscle. It reads the live
// session itself, so a set ticked behind it (another device, another tab) shows up while it is open.
import { createMemo, createSignal, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { MUSCLE_NAME } from '../lib/muscles.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import BodyMap from './BodyMap.solid.tsx'
import Button from './Button.solid.tsx'
import { createSessionLoad } from './workout-pieces/create-session-load.solid.ts'
import { SESSION_ROWS, sessionMuscles, sessionRow } from './workout-pieces/session-muscles-core.ts'

export function SessionMuscles(props: { close: () => void }) {
  const entries = useStore.select((s) => s.S.active?.entries)
  const body = useStore.select((s) => s.S.body)
  const { load, levels } = createSessionLoad(entries)
  const [all, setAll] = createSignal(false)
  const muscles = createMemo(() => sessionMuscles(load()))
  const shown = createMemo(() => (all() ? muscles() : muscles().slice(0, SESSION_ROWS)))
  return (
    <div class="sm-sheet">
      <div class="row between" style={{ 'margin-bottom': '8px' }}>
        <h3 style={{ margin: 0 }}>What this session hits</h3>
        <Button size="sm" variant="ghost" onClick={() => props.close()}>
          Done
        </Button>
      </div>
      <BodyMap class="bm-session" levels={levels()} body={body()} />
      <div class="hm-legend sm-legend">
        <span class="hm-c l4" />
        Already worked
        <span class="hm-c l1" />
        Still to come
      </div>
      <For each={shown()} keyed={false}>
        {(m) => {
          const row = createMemo(() => {
            const p = load().planned[m()]
            return p ? sessionRow(load().done[m()] || 0, p) : null
          })
          return (
            <Show when={row()}>
              {(r) => (
                <div class="mrow" data-muscle-session={m()}>
                  <span class="nm">{MUSCLE_NAME[m()]}</span>
                  <span class="bar">
                    <i style={{ width: r().width }} />
                  </span>
                  <span class="v sess" aria-label={r().label}>
                    {r().text}
                  </span>
                </div>
              )}
            </Show>
          )
        }}
      </For>
      <Show when={muscles().length > SESSION_ROWS}>
        <div style={{ height: '8px' }} />
        <Button
          trailingIcon={all() ? 'chevronUp' : 'chevronDown'}
          aria-expanded={all() ? 'true' : 'false'}
          onClick={() => setAll((v) => !v)}
        >
          {all() ? 'Show less' : 'Show more'}
        </Button>
      </Show>
    </div>
  )
}

/** Opens the session's muscle sheet from the workout header. */
export const sessionMusclesSheet = () => openSolidSheet((close) => <SessionMuscles close={close} />)
