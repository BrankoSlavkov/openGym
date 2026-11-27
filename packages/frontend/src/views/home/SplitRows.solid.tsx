/** @jsxImportSource @solidjs/web */
// A weekday trained separately (#908), on Home (migration-plan.md, C1): each of today's sessions gets
// a row of its own, with its own Start and its own Done. Only while nothing runs; a running one is
// the today row.
import { For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { tappable } from '../../solid/tappable.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { MiniBodyMap } from '../../shell/react-parts.ts'
import { startOrPreview } from '../../components/start/start-sheets.ts'
import type { daySessionsStatus } from '../../lib/day-sessions.ts'

type Session = ReturnType<typeof daySessionsStatus>[number]

const greenTag = { color: 'var(--green)', background: 'color-mix(in srgb,var(--green) 16%,transparent)' }

export default function SplitRows(props: { sessions: Session[] }) {
  const body = useStore.select((s) => s.S.body)
  return (
    <For each={props.sessions} keyed={(x: Session) => x.ids.join('+')}>
      {(x, i) => {
        const name = () => deriveSessionName(x().routines.map((r) => r.name))
        return (
          <div
            class="today-row today-split"
            data-tour={i() ? undefined : 'today'}
            {...tappable(() => startOrPreview(x().ids))}
          >
            <div class="row" style={{ gap: '9px', 'min-width': 0 }}>
              <span class="lrow-i" style={{ background: x().done ? 'var(--surface-3)' : 'var(--acc)' }}>
                <Icon
                  name={x().done ? 'checkCircle' : glyphOf(x().routines[0]?.emoji)}
                  style={x().done ? { color: 'var(--green)' } : undefined}
                />
              </span>
              <div style={{ 'min-width': 0 }}>
                <div class="lbl2">Today · {`${String(i() + 1)} of ${String(props.sessions.length)}`}</div>
                <div class="ttl">{x().done ? `${name()} (done)` : name()}</div>
              </div>
            </div>
            <Show
              when={!x().done}
              fallback={
                <span class="tag" style={greenTag}>
                  Done
                </span>
              }
            >
              <span class="row" style={{ gap: '8px' }}>
                <ReactIsland component={MiniBodyMap} props={{ routines: x().routines, body: body() }} />
                <span class="tag acc">Start</span>
              </span>
            </Show>
          </div>
        )
      }}
    </For>
  )
}
