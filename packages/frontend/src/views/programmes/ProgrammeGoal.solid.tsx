/** @jsxImportSource @solidjs/web */
// A programme's goal, for the Coach (migration-plan.md, C7b; was in Programmes.tsx): a draft while
// typing, saved with its button.
import { createMemo, createSignal } from 'solid-js'
import { PROGRAMME_GOAL_MAX, cleanProgrammeGoal } from '../../../../shared/src/coach/programme-goal.ts'
import { Button, Section, TextArea } from '../../components/ui.solid.ts'

export default function ProgrammeGoal(props: { goal: string; onSave: (goal: string) => void }) {
  const [draft, setDraft] = createSignal<string | null>(null)
  const value = createMemo(() => draft() ?? props.goal)
  const clean = createMemo(() => cleanProgrammeGoal(value()))
  return (
    <Section title="Goal" footer="Your coach uses this goal when reviewing your training.">
      <form
        style={{ display: 'grid', gap: '8px', padding: '12px', 'justify-items': 'start' }}
        onSubmit={(event) => {
          event.preventDefault()
          if (clean() === props.goal) return
          props.onSave(clean())
          setDraft(null)
        }}
      >
        <TextArea
          aria-label="Goal"
          placeholder="What do you want to achieve by the end of this programme?"
          value={value()}
          maxlength={PROGRAMME_GOAL_MAX}
          rows={4}
          style={{ width: '100%' }}
          onInput={(event) => setDraft(event.currentTarget.value)}
        />
        <Button type="submit" size="sm" variant="tinted" disabled={clean() === props.goal}>
          Save goal
        </Button>
      </form>
    </Section>
  )
}
