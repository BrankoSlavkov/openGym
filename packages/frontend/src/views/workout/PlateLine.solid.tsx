/** @jsxImportSource @solidjs/web */
// The plates of a row where the stack changes, in Solid (PlateLine.tsx is the React one; the words are
// block-lines.ts plateLine).
import { Show } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { plateLine } from './block-lines.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function PlateLine(props: { ctx: BlockCtx; rowKey: string }) {
  return (
    <Show when={plateLine(props.ctx, props.rowKey)}>
      {(line) => (
        <div class="plateline">
          <Icon name="plate" />
          <span>
            {line().text}
            <Show when={line().short}>
              {(short) => (
                <>
                  {' '}
                  · <span class="short">{short()}</span>
                </>
              )}
            </Show>
          </span>
          <Show when={line().moves}>
            <span class="moves">{line().moves}</span>
          </Show>
        </div>
      )}
    </Show>
  )
}
