/** @jsxImportSource @solidjs/web */
// What a set's number wears, in Solid (SetMarks.tsx is the React one): failure, its colour tag, its trend.
import { Show } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import { isFailureSet } from '../../lib/workout-model.ts'
import { trendGlyph } from '../../lib/set-trend.ts'
import { setTagOf } from '../../lib/set-tags.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function SetMarks(props: { ctx: BlockCtx; s: SetRow; i: number }) {
  // A set taken to failure wears a small "F" on its number, the button every row's menu opens
  // from. The button's own label speaks for it, so a screen reader hears it with the set number.
  return (
    <>
      <Show when={isFailureSet(props.s)}>
        <span class="failmark" aria-hidden="true">
          F
        </span>
      </Show>
      {/* The set's colour tag: its shape in its colour, beside the number; said with the number. */}
      <Show when={setTagOf(props.s)}>
        {(tag) => (
          <span class="settag" style={{ '--tag': tag().color }} aria-hidden="true">
            {tag().shape}
          </span>
        )}
      </Show>
      <Show when={props.ctx.trends?.[props.i]}>
        {(tr) => (
          <span class={'settrend ' + (tr().dir > 0 ? 'up' : tr().dir < 0 ? 'down' : 'same')} aria-hidden="true">
            {trendGlyph(tr())}
          </span>
        )}
      </Show>
    </>
  )
}
