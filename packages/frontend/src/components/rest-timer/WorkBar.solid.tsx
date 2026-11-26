/** @jsxImportSource @solidjs/web */
// The work countdown during a timed set (issue #16), in its own colour, with a Done that logs the
// time actually held. A hold that runs itself trades Cancel for the chain's row: Restart and Stop
// auto cover it.
import { Show } from 'solid-js'
import { useUI, type WorkTimer } from '../../store/useUI.ts'
import Button from '../Button.solid.tsx'
import AutoRow from './AutoRow.solid.tsx'
import { clock, fillOf } from './rest-left.ts'

export default function WorkBar(props: { w: WorkTimer }) {
  return (
    <div id="timer" class={'working' + (props.w.auto ? ' auto' : '') + (props.w.paused ? ' paused' : '')}>
      <div class="bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${fillOf(props.w)})` }} />
      </div>
      <div class="tclock">
        <span class="t">
          {props.w.left <= 0 && props.w.overtime ? '+' + clock(-props.w.left) : clock(props.w.left)}
        </span>
        <Show when={props.w.label}>
          <span class="lbl">{props.w.paused ? 'Paused' + ' · ' + props.w.label : props.w.label}</span>
        </Show>
      </div>
      <div class="acts">
        <Show when={!props.w.auto}>
          <Button size="sm" onClick={() => useUI.getState().stopWork()}>
            Cancel
          </Button>
        </Show>
        <Button size="sm" variant="primary" icon="check" onClick={() => useUI.getState().finishWorkEarly()}>
          Done
        </Button>
      </div>
      <Show when={props.w.auto}>
        <AutoRow paused={props.w.paused} />
      </Show>
    </div>
  )
}
