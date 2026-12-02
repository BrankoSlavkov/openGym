/** @jsxImportSource @solidjs/web */
// "Automatic reviews" (Coach menu): whether the Coach looks by itself, and when.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { Section, Row, SelectRow } from '../../components/ui.solid.ts'
import { cadenceOf, setCadenceMode, setEveryWorkouts, setWeekly, type CadenceMode } from './cadence.ts'

const MODES: { value: CadenceMode; label: string; subtitle?: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'weekly', label: 'Weekly', subtitle: 'On a day and time you choose' },
  { value: 'every', label: 'After every few workouts', subtitle: 'As soon as you have logged enough' },
]
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((label, value) => ({
  value,
  label,
}))
const COUNTS = [3, 4, 5, 6, 8, 10].map((value) => ({ value, label: `${value} workouts` }))

export default function CadenceSheet() {
  const coach = useStore.select((s) => s.S.coach)
  const cadence = createMemo(() => cadenceOf(coach()))
  const mode = createMemo((): CadenceMode => {
    const c = cadence()
    return !c ? 'off' : c.weekly ? 'weekly' : 'every'
  })
  return (
    <>
      <h3>Automatic reviews</h3>
      <Section
        footer={
          mode() === 'off'
            ? 'Off. The Coach only looks when you ask.'
            : 'You are only notified when the Coach actually has something to suggest.'
        }
      >
        <SelectRow
          icon="clock"
          iconTint="var(--purple)"
          title="When"
          value={mode()}
          onChange={(m) => void setCadenceMode(m)}
          options={MODES}
        />
        <Show when={mode() === 'weekly'}>
          <SelectRow
            icon="calendar"
            iconTint="var(--orange)"
            title="Day"
            value={cadence()?.weekly?.day ?? 0}
            onChange={(day) => setWeekly({ day })}
            options={DAYS}
          />
          <Row icon="clock" iconTint="var(--purple)" title="Time">
            <input
              type="time"
              class="timef"
              value={cadence()?.weekly?.time || '18:00'}
              onInput={(e) => setWeekly({ time: e.currentTarget.value })}
            />
          </Row>
        </Show>
        <Show when={mode() === 'every'}>
          <SelectRow
            icon="dumbbell"
            iconTint="var(--teal)"
            title="After how many workouts"
            value={cadence()?.everyWorkouts || 4}
            onChange={setEveryWorkouts}
            options={COUNTS}
          />
        </Show>
      </Section>
    </>
  )
}
