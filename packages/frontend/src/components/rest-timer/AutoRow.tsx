/** @jsxImportSource @solidjs/web */
// Timed holds that run themselves (lib/auto-holds.ts): the chain's own controls, a second row under
// the clock of the count-in and of the hold. Pause holds whichever clock runs, Restart takes the
// hold back to its count-in (nothing logged for the try it drops), Stop auto ends the chain and
// leaves the rest of the workout as it always was. Big enough for a thumb mid-plank.
import { Show } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import Button from '../Button.solid.tsx'

export default function AutoRow(props: { paused?: boolean; restart?: boolean }) {
  return (
    <div class="autorow" role="group" aria-label="Timed holds start by themselves">
      <Button
        size="sm"
        icon={props.paused ? 'play' : 'pause'}
        aria-pressed={props.paused ? 'true' : 'false'}
        onClick={() => (props.paused ? useUI.getState().resumeAuto() : useUI.getState().pauseAuto())}
      >
        {props.paused ? 'Resume' : 'Pause'}
      </Button>
      <Show when={props.restart !== false}>
        <Button size="sm" icon="reset" onClick={() => useUI.getState().restartHold()}>
          Restart
        </Button>
      </Show>
      <Button size="sm" icon="xmark" onClick={() => useUI.getState().stopAuto()}>
        Stop auto
      </Button>
    </div>
  )
}
