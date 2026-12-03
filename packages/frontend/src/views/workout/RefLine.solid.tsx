/** @jsxImportSource @solidjs/web */
// "Last time" or the best set, in Solid (RefLine.tsx is the React one; block-lines.ts refLine). A tap
// switches between the two for the whole profile.
import { For, Show } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { refLine } from './block-lines.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function RefLine(props: { ctx: BlockCtx }) {
  return (
    <Show when={refLine(props.ctx)}>
      {(line) => (
        // The button's text is the reference, which says nothing about what a tap does; its name
        // carries both, the reference first as it reads on screen, then the switch.
        <button
          type="button"
          class="refline small dim"
          title={line().action}
          aria-label={`${line().text}. ${line().action}`}
          onClick={() => {
            const best = line().refBest
            props.ctx.update((s) => {
              s.logRef = best ? 'last' : 'best'
            })
          }}
        >
          <span>
            <Show when={line().has} fallback={line().text}>
              {line().label} (
              <time datetime={line().d} title={line().date}>
                {line().ago}
              </time>
              ):{' '}
              <For each={line().sets} keyed={false}>
                {(l, i) => (
                  <>
                    {i ? ', ' : ''}
                    {l()}
                  </>
                )}
              </For>
            </Show>
          </span>
          <Icon name="history" />
        </button>
      )}
    </Show>
  )
}
