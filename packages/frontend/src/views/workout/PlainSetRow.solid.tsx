/** @jsxImportSource @solidjs/web */
// A plain set row (anything but a reps L/R stack), in Solid (PlainSetRow.tsx is the React one). Its
// own component since a timed per-side hold draws two of them, L then R, inside one swipe.
import { Show } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Check } from '../../components/ui.solid.ts'
import SetMarks from './SetMarks.solid.tsx'
import EffortCell from './EffortCell.solid.tsx'
import NumCell from './NumCell.solid.tsx'
import type { NumCol } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function PlainSetRow(props: { ctx: BlockCtx; s: SetRow; i: number }) {
  const c = () => props.ctx
  const effort = () => {
    const col3 = c().col3
    return col3 && 'eff' in col3 ? col3 : null
  }
  const inc = (): NumCol | null => {
    const col3 = c().col3
    return col3 && !('eff' in col3) ? col3 : null
  }
  return (
    <div
      ref={(el) => c().onSetRowRef?.(props.i, el)}
      data-tour="set"
      class={'setrow' + (props.s.done ? ' done' : '') + (c().col3 ? ' eff3' : '') + (c().timed ? ' timed' : '')}
    >
      <button
        type="button"
        class="n"
        aria-label={c().inEx(c().trendSay(props.i, c().failSay(props.s, c().setSay(props.s, props.i))))}
        aria-describedby={c().optsId}
        title="More"
        onClick={() => c().openSetMenu(props.s, props.i)}
      >
        {c().setNumOf(props.s, props.i)}
        <SetMarks ctx={c()} s={props.s} i={props.i} />
      </button>
      {/* Both words sit in the pill's one grid cell (::before/::after, hidden), so Left and
          Right are as wide as the longer of the two and the inputs after them line up (#322). */}
      <Show when={c().sideTagOf(props.s)}>
        {(tag) => (
          <span class="tag acc nocap sidepill" data-l="Left" data-r="Right">
            <span>{tag()}</span>
          </span>
        )}
      </Show>
      <NumCell ctx={c()} s={props.s} i={props.i} col={c().col1} cls="w" />
      <Show when={c().col2}>
        {(col2) => <NumCell ctx={c()} s={props.s} i={props.i} col={col2()} cls={col2().dec ? 'r dec' : 'r'} />}
      </Show>
      <Show when={effort()}>{(col3) => <EffortCell ctx={c()} s={props.s} i={props.i} col={col3()} />}</Show>
      <Show when={inc()}>{(col3) => <NumCell ctx={c()} s={props.s} i={props.i} col={col3()} cls="r inc" />}</Show>
      {/* A timed set is started, not typed: the timer counts the hold down and checks the
          set off itself. The checkbox stays for anyone who timed it on their own watch. */}
      <Show when={c().timed && !c().editing}>
        <button
          class="setgo"
          aria-label={c().inSet(props.s, props.i, 'Start set')}
          disabled={!!props.s.done || !!c().working}
          onClick={() => c().onStartTimed(props.i)}
        >
          <Icon name="play" />
        </button>
      </Show>
      <Check
        checked={!!props.s.done}
        tour="tick"
        label={c().doneSay(props.s, props.i)}
        onChange={() => c().onToggle(props.i)}
      />
    </div>
  )
}
