/** @jsxImportSource @solidjs/web */
import { REST_MAX, REST_PAUSE_MIN, REST_PAUSE_MAX, fmtRest, fmtDuration } from '../../lib/duration.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { durationSheet } from '../../components/DurationWheel.solid.tsx'
import { Section, Row } from '../../components/ui.solid.ts'
import { useStore } from '../../store/useStore.ts'

// Settings → Workout → Rest: the rest timer, the warm-ups' and the next exercise's rest, and the
// rest-pause burst's.
export default function RestSection() {
  const rest = useStore.select((s) => s.S.restSec)
  const restPause = useStore.select((s) => s.S.restPauseSec || 15)
  const warmAll = useStore.select((s) => (typeof s.S.warmupRestSec === 'number' ? s.S.warmupRestSec : null))
  const nextAll = useStore.select((s) => (typeof s.S.nextRestSec === 'number' ? s.S.nextRestSec : null))
  const update = useStore.getState().update
  const restRow = (
    <Row
      icon="timer"
      iconTint="var(--orange)"
      title="Rest timer"
      value={fmtRest(rest())}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: 'Rest timer',
          value: rest(),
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
      value={fmtDuration(restPause())}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: 'Rest-pause rest',
          value: restPause(),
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

  // The rest between warm-up sets for every exercise without its own (Discord: seals' "separate
  // warm-up rest"). Absent is like the work sets, 0 no timer (lib/supersetFlow.js warmupRestSecFor).
  const setWarm = (v: number | null) =>
    update((s) => {
      if (v === null) delete s.warmupRestSec
      else s.warmupRestSec = v
    })
  const warmupRestRow = (
    <Row
      icon="timer"
      iconTint="var(--yellow)"
      title="Rest between warm-ups"
      accessory="chevron"
      subtitle="The last warm-up still gets the full rest before your first work set."
      value={warmAll() === null ? 'Like the work sets' : (warmAll() ?? 0) > 0 ? fmtRest(warmAll() ?? 0) : 'No timer'}
      onClick={() =>
        menuSheet({
          title: 'Rest between warm-ups',
          items: [
            { icon: 'timer', label: 'Like the work sets', on: warmAll() === null, onClick: () => setWarm(null) },
            { icon: 'pause', label: 'No timer', on: warmAll() === 0, onClick: () => setWarm(0) },
            {
              icon: 'clock',
              label: 'Pick a time',
              on: warmAll() !== null && (warmAll() ?? 0) > 0,
              onClick: () =>
                durationSheet({
                  title: 'Rest between warm-ups',
                  value: warmAll() !== null && (warmAll() ?? 0) > 0 ? (warmAll() ?? 0) : 30,
                  max: REST_MAX,
                  off: 'No timer',
                  onDone: (v) => setWarm(v > 0 ? v : 0),
                }),
            },
          ],
        })
      }
    />
  )

  // The rest into the next exercise for every exercise without its own (D#487). Absent is like
  // the work sets, 0 no timer (lib/supersetFlow.js transitionRestFor).
  const setNext = (v: number | null) =>
    update((s) => {
      if (v === null) delete s.nextRestSec
      else s.nextRestSec = v
    })
  const nextRestRow = (
    <Row
      icon="timer"
      iconTint="var(--teal)"
      title="Rest before the next exercise"
      accessory="chevron"
      subtitle="After the last set of an exercise, while you walk to the next machine."
      value={nextAll() === null ? 'Like the work sets' : (nextAll() ?? 0) > 0 ? fmtRest(nextAll() ?? 0) : 'No timer'}
      onClick={() =>
        menuSheet({
          title: 'Rest before the next exercise',
          items: [
            { icon: 'timer', label: 'Like the work sets', on: nextAll() === null, onClick: () => setNext(null) },
            { icon: 'pause', label: 'No timer', on: nextAll() === 0, onClick: () => setNext(0) },
            {
              icon: 'clock',
              label: 'Pick a time',
              on: nextAll() !== null && (nextAll() ?? 0) > 0,
              onClick: () =>
                durationSheet({
                  title: 'Rest before the next exercise',
                  value: nextAll() !== null && (nextAll() ?? 0) > 0 ? (nextAll() ?? 0) : 120,
                  max: REST_MAX,
                  off: 'No timer',
                  onDone: (v) => setNext(v > 0 ? v : 0),
                }),
            },
          ],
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
      {warmupRestRow}
      {nextRestRow}
      {restPauseRow}
    </Section>
  )
}
