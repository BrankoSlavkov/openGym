/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../NewExDefaultsSheet.styles.ts'

// Settings → Workout → New exercises start with (QOL Q10): the sets and reps (and the hold's
// seconds) an exercise gets when you add it to a routine or a workout. Saved as S.newExDefaults;
// lib/history.js pickedExerciseConfig reads it. Cardio keeps its one block of time.
import { createSignal, Show } from 'solid-js'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { useStore } from '../../store/useStore.ts'
import { NEW_EX_DEFAULTS, newExDefaultsOf } from '../../lib/history.ts'
import { Stepper, Button } from '../ui.solid.ts'

export function NewExDefaultsSheet(props: { close: () => void }) {
  const { S, update } = useStore.getState()
  const [d, setD] = createSignal(newExDefaultsOf(S))
  const plain = () => {
    const { sets, reps, sec } = d()
    return sets === NEW_EX_DEFAULTS.sets && reps === NEW_EX_DEFAULTS.reps && sec === NEW_EX_DEFAULTS.sec
  }
  const save = () => {
    update((s) => {
      if (plain()) delete s.newExDefaults
      else s.newExDefaults = { ...d() }
    })
    props.close()
  }
  return (
    <>
      <h3>New exercises start with</h3>
      <p class="intg-lead">
        What an exercise gets when you add it to a routine or a workout. You can still change each one after.
      </p>
      <div {...sx('nexd', styles.nexd)}>
        <Stepper
          label="Sets"
          ariaLabel="Sets"
          value={d().sets}
          min={1}
          max={10}
          decimal={false}
          onChange={(v) => setD((x) => ({ ...x, sets: v }))}
        />
        <Stepper
          label="Reps"
          ariaLabel="Reps"
          value={d().reps}
          min={1}
          max={50}
          decimal={false}
          onChange={(v) => setD((x) => ({ ...x, reps: v }))}
        />
        <Stepper
          label="Seconds for a hold"
          ariaLabel="Seconds for a hold"
          value={d().sec}
          step={5}
          min={5}
          max={600}
          decimal={false}
          onChange={(v) => setD((x) => ({ ...x, sec: v }))}
        />
      </div>
      <p class="muted small nexd-note">Cardio keeps starting as one block of time.</p>
      <Button variant="primary" onClick={save}>
        Save
      </Button>
      <Show when={!plain()}>
        <Button variant="plain" onClick={() => setD({ ...NEW_EX_DEFAULTS })}>
          Back to 3 × 10
        </Button>
      </Show>
    </>
  )
}

export const newExDefaultsSheet = () => openSolidSheet((close) => <NewExDefaultsSheet close={close} />)
