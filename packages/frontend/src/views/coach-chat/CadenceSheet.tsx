import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { emptyCoach } from '../../lib/coach.ts'
import { ensureAiConsent, isDeclined } from '../../lib/coach-api.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import { Section, Row, SelectRow } from '../../components/ui.tsx'
import type { CoachNamespace } from '../../lib/domain-types.ts'
import type { OpenSheet, Update } from './types.ts'

export const cadenceLabel = (coach: CoachNamespace) => {
  const c = coach.cadence && coach.cadence !== 'off' ? coach.cadence : null
  if (!c) return 'Off'
  if (c.weekly) return 'Weekly'
  return 'After every few workouts'
}

// The weekly part of a cadence, when it has one.
const weeklyOf = (c: CoachNamespace['cadence']) => (c && c !== 'off' ? c.weekly : undefined)

export function cadenceSheet(openSheet: OpenSheet, update: Update) {
  openSheet(() => <CadenceSheet update={update} />)
}
export default function CadenceSheet({ update }: { update: Update }) {
  const coach = useStore((s) => s.S.coach) || emptyCoach()
  const cadence = coach.cadence && coach.cadence !== 'off' ? coach.cadence : null
  const mode = !cadence ? 'off' : cadence.weekly ? 'weekly' : 'every'
  const weekly = cadence?.weekly
  // A phone with its own key runs them itself, and only while the app is open (lib/coach-schedule.js).

  const onPhone = false
  // Automatic reviews send your training while nobody is looking, so switching them on is where
  // the data-sharing question is asked for them. "Not now" leaves them off.
  const setMode = async (m: string) => {
    if (m !== 'off') {
      try {
        await ensureAiConsent()
      } catch (e) {
        if (!isDeclined(e)) useUI.getState().toast(requestErrorText(e, {}, 'Could not ask the Coach'))
        return
      }
    }
    update((s) => {
      const c = (s.coach = s.coach || emptyCoach())
      c.cadence = m === 'off' ? 'off' : m === 'weekly' ? { weekly: { day: 0, time: '18:00' } } : { everyWorkouts: 4 }
    })
  }
  const patch = (fn: (c: CoachNamespace) => void) =>
    update((s) => {
      const c = (s.coach = s.coach || emptyCoach())
      fn(c)
    })
  return (
    <>
      <h3>Automatic reviews</h3>
      <Section
        footer={
          mode === 'off'
            ? 'Off. The Coach only looks when you ask.'
            : 'You are only notified when the Coach actually has something to suggest.' +
              (onPhone
                ? ' ' +
                  'On this phone the Coach can only look while the app is open: right after a workout, or the next time you open it.'
                : '')
        }
      >
        <SelectRow
          icon="clock"
          iconTint="var(--purple)"
          title="When"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'weekly', label: 'Weekly', subtitle: 'On a day and time you choose' },
            { value: 'every', label: 'After every few workouts', subtitle: 'As soon as you have logged enough' },
          ]}
        />
        {mode === 'weekly' && (
          <>
            <SelectRow
              icon="calendar"
              iconTint="var(--orange)"
              title="Day"
              value={weekly?.day ?? 0}
              onChange={(v) =>
                patch((c) => {
                  c.cadence = { weekly: { ...weeklyOf(c.cadence), day: v } }
                })
              }
              options={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => ({
                value: i,
                label: d,
              }))}
            />
            <Row icon="clock" iconTint="var(--purple)" title="Time">
              <input
                type="time"
                className="timef"
                value={weekly?.time || '18:00'}
                onChange={(e) =>
                  patch((c) => {
                    c.cadence = { weekly: { ...weeklyOf(c.cadence), time: e.target.value } }
                  })
                }
              />
            </Row>
          </>
        )}
        {mode === 'every' && (
          <SelectRow
            icon="dumbbell"
            iconTint="var(--teal)"
            title="After how many workouts"
            value={cadence?.everyWorkouts || 4}
            onChange={(v) =>
              patch((c) => {
                c.cadence = { everyWorkouts: v }
              })
            }
            options={[3, 4, 5, 6, 8, 10].map((n) => ({ value: n, label: n === 1 ? `${n} workout` : `${n} workouts` }))}
          />
        )}
      </Section>
    </>
  )
}
