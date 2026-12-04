/** @jsxImportSource @solidjs/web */
import { useStore } from '../../store/useStore.ts'
import { REST_MAX, REST_PAUSE_MIN, REST_PAUSE_MAX, fmtRest, fmtDuration } from '../../lib/duration.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { durationSheet } from '../../components/DurationWheel.solid.tsx'
import { Section, Row } from '../../components/ui.solid.ts'

// Settings → Workout → Rest: the rest timer, the warm-ups' and the next exercise's rest, and the
// rest-pause burst's.
export default function RestSection() {
  const nextRestSec = useStore.select((s) => s.S.nextRestSec)
  const restPauseSec = useStore.select((s) => s.S.restPauseSec)
  const restSec = useStore.select((s) => s.S.restSec)
  const warmupRestSec = useStore.select((s) => s.S.warmupRestSec)
  const update = useStore.getState().update

  const restRow = (
    <Row
      icon="timer"
      iconTint="var(--orange)"
      title="Rest timer"
      value={fmtRest(restSec())}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: 'Rest timer',
          value: restSec(),
          max: REST_MAX,
          off: 'Off',
          footer: 'Scroll to 0:00 to turn the rest timer off.',
          onDone: (v) =>
            update((s) => {
              s.restSec = v
            }),
        })
      }
    />
  )
  // Default for a rest-pause burst added live on a plain set. A planned exercise's own "Rest (s)"
  // (in its drop set / burst config) overrides it, the same way the main rest timer is the
  // fallback for an exercise without a rest of its own. On the wheel too, 5 s to 5 min: the
  // burst's rest is never 0 (lib/history.js keeps it at 5 s at least), so the wheel stops there.
  const restPauseRow = (
    <Row
      icon="bolt"
      iconTint="var(--orange)"
      title="Rest-pause rest"
      value={fmtDuration(restPauseSec() || 15)}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: 'Rest-pause rest',
          value: restPauseSec() || 15,
          min: REST_PAUSE_MIN,
          max: REST_PAUSE_MAX,
          footer: 'The short break between the bursts of a rest-pause set.',
          onDone: (v) =>
            update((s) => {
              s.restPauseSec = v
            }),
        })
      }
    />
  )

  return (
    <Section
      title="Rest"
      footer="Each exercise can have its own rest too. Set it in the exercise settings of a routine."
    >
      {restRow}
      <OptionalRestRow
        iconTint="var(--yellow)"
        title="Rest between warm-ups"
        subtitle="The last warm-up still gets the full rest before your first work set."
        seconds={warmupRestSec()}
        initialSeconds={30}
        onChange={(v) =>
          update((s) => {
            if (v === null) delete s.warmupRestSec
            else s.warmupRestSec = v
          })
        }
      />
      <OptionalRestRow
        iconTint="var(--teal)"
        title="Rest before the next exercise"
        subtitle="After the last set of an exercise, while you walk to the next machine."
        seconds={nextRestSec()}
        initialSeconds={120}
        onChange={(v) =>
          update((s) => {
            if (v === null) delete s.nextRestSec
            else s.nextRestSec = v
          })
        }
      />
      {restPauseRow}
    </Section>
  )
}

// An unset rest follows the work sets. A saved zero turns off this timer only.
function OptionalRestRow(props: {
  iconTint: string
  title: string
  subtitle: string
  seconds: number | null | undefined
  initialSeconds: number
  onChange: (seconds: number | null) => void
}) {
  const seconds = () => {
    const value = props.seconds
    return typeof value === 'number' ? value : null
  }
  const value = () => {
    const current = seconds()
    if (current === null) return 'Like the work sets'
    return current > 0 ? fmtRest(current) : 'No timer'
  }
  const open = () => {
    const current = seconds()
    const { title, initialSeconds, onChange } = props
    const hasTime = current !== null && current > 0
    menuSheet({
      title,
      items: [
        { icon: 'timer', label: 'Like the work sets', on: current === null, onClick: () => onChange(null) },
        { icon: 'pause', label: 'No timer', on: current === 0, onClick: () => onChange(0) },
        {
          icon: 'clock',
          label: 'Pick a time',
          on: hasTime,
          onClick: () =>
            durationSheet({
              title,
              value: hasTime ? current : initialSeconds,
              max: REST_MAX,
              off: 'No timer',
              onDone: (v) => onChange(v > 0 ? v : 0),
            }),
        },
      ],
    })
  }
  return (
    <Row
      icon="timer"
      iconTint={props.iconTint}
      title={props.title}
      accessory="chevron"
      subtitle={props.subtitle}
      value={value()}
      onClick={open}
    />
  )
}
