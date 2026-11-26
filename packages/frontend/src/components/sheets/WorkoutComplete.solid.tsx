/** @jsxImportSource @solidjs/web */
// Shown when the last exercise's last set is checked: finish, or keep going (migration-plan.md, B1;
// was WorkoutComplete.tsx).
/* Drop-set drops and rest-pause bursts are edited inline on the set row itself (Workout.tsx),
   no sheet, no timer. A planned exercise (see the "Intensifier" config below) arrives with them
   already computed via applyIntensifierPlan; an unplanned straight set can still grow one live
   by tapping "+ Drop"/"+ Burst", which appends with the same suggested-next-value math. */
import { useUI } from '../../store/useUI.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import { finishWorkout } from './shared/react-sheet-parts.ts'

function WorkoutComplete(props: { close: () => void }) {
  return (
    <div style={{ 'text-align': 'center', padding: '8px 0' }}>
      <div style={{ 'font-size': '2.75rem', display: 'flex', 'justify-content': 'center', color: 'var(--acc-ink)' }}>
        <Icon name="checkCircle" />
      </div>
      <h3 style={{ margin: '8px 0' }}>That's the whole workout!</h3>
      <div class="muted small" style={{ 'margin-bottom': '16px' }}>
        All exercises done. Nice work! Finish up, or add another one if you’ve got more in you.
      </div>
      <Button
        variant="primary"
        icon="flag"
        onClick={() => {
          props.close()
          finishWorkout()
        }}
      >
        Finish workout
      </Button>
      <div style={{ height: '8px' }} />
      <Button
        onClick={() => {
          props.close()
          useUI.getState().toast('Keep going: tap “+ Add exercise” below')
        }}
      >
        Continue workout
      </Button>
    </div>
  )
}

export const workoutCompleteSheet = () =>
  openSolidSheet((close) => <WorkoutComplete close={close} />, { kind: 'center' })
