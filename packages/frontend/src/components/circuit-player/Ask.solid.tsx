/** @jsxImportSource @solidjs/web */
// An AMRAP's last station ran out mid-round: how many reps of it did you get in?
import { createSignal } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../CircuitPlayer.styles.ts'
import { useCircuit, type CircuitRun } from '../../store/useCircuit.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import { nameOf } from './player-model.ts'

export default function Ask(props: { run: CircuitRun; m: number }) {
  const [reps, setReps] = createSignal(0)
  return (
    <div class="cp-body cp-ask">
      <h2 {...sx('cp-ready-h', styles.cpReadyH)}>Time!</h2>
      <p class="cp-ready-s">{`How many reps of ${nameOf(props.run.stations[props.m]?.id)} did you get in?`}</p>
      <div {...sx('cp-ask-n', styles.cpAskN)} aria-live="polite">
        {reps()}
      </div>
      <div {...sx('cp-ask-row', componentStyles.cpAskRow)}>
        <button
          type="button"
          class="cp-round-btn"
          aria-label="Fewer reps"
          onClick={() => setReps((r) => Math.max(0, r - 1))}
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          class="cp-round-btn"
          aria-label="More reps"
          onClick={() => setReps((r) => Math.min(999, r + 1))}
        >
          <Icon name="plus" />
        </button>
      </div>
      <Button variant="primary" onClick={() => useCircuit.getState().finish(reps())}>
        Save
      </Button>
    </div>
  )
}
