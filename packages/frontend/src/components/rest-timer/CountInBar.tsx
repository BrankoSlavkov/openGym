/** @jsxImportSource @solidjs/web */
// The 3-2-1 before a hold that starts by itself: the number (drawn anew each second, so its
// animation plays again), the hold it is for, Go now and the chain's row.
import { For } from 'solid-js'
import { useUI, type CountIn } from '../../store/useUI.ts'
import Button from '../Button.solid.tsx'
import AutoRow from './AutoRow.solid.tsx'
import { fillOf } from './rest-left.ts'

export default function CountInBar(props: { c: CountIn }) {
  const n = () => props.c.left ?? props.c.total
  return (
    <div id="timer" class={'countin auto' + (props.c.paused ? ' paused' : '')}>
      <div class="bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${fillOf(props.c)})` }} />
      </div>
      <div class="tclock">
        <For each={[n()]}>
          {(x) => (
            <span class="t" aria-hidden="true">
              {x}
            </span>
          )}
        </For>
        <span class="lbl">
          {props.c.waiting ? 'Waiting till you close that' : `Get ready: ${props.c.owner?.label || ''}`}
        </span>
      </div>
      <div class="acts">
        <Button size="sm" variant="primary" icon="play" onClick={() => useUI.getState().goNow()}>
          Go now
        </Button>
      </div>
      <AutoRow paused={props.c.paused} />
    </div>
  )
}
