/** @jsxImportSource @solidjs/web */
import { createSignal } from 'solid-js'
import { type ProjectedWorkout } from '../trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtDate } from '../../lib/format.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { commentOnWorkout } from '../../data/trainer.solid.ts'
import { Button, TextArea } from '../ui.solid.ts'
import type { MemberSheetProps } from './model.ts'

export function CommentSheet(props: MemberSheetProps & { workout: ProjectedWorkout }) {
  const toast = useUI.getState().toast
  const [text, setText] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const go = () => {
    setBusy(true)
    commentOnWorkout({ memberId: props.member.id, workoutId: props.workout.id, text: text().trim() })
      .then(() => {
        toast(`Sent to ${props.member.name}`)
        props.close()
        props.done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  return (
    <>
      <h3>{`Comment on ${props.workout.name || 'Workout'}`}</h3>
      <p class="intg-lead">
        {fmtDate(props.workout.d)}. {`${props.member.name} reads it in their inbox.`}
      </p>
      <TextArea
        rows={4}
        maxlength={1000}
        value={text()}
        onInput={(e) => setText(e.currentTarget.value)}
        placeholder="Clean reps! Add 2.5 next time."
        aria-label="Comment"
        autofocus
      />
      <div style={{ height: '12px' }} />
      <Button variant="primary" disabled={busy() || !text().trim()} onClick={go}>
        Send
      </Button>
    </>
  )
}
