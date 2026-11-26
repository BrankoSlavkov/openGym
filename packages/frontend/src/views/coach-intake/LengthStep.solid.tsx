/** @jsxImportSource @solidjs/web */
// The session-length screen of the intake (migration-plan.md, C6; was inline in CoachIntake.tsx).
// A duration, not a clock time: the app's own wheels (hours, minutes in fives), like every other
// time picker, never the native time input, which insists on AM/PM.
import { For } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import HourMinuteWheel from '../../components/duration-wheel/HourMinuteWheel.solid.tsx'
import { styles as x } from '../CoachIntake.styles.ts'
import { QUICK_MIN, toHHMM, type Answers } from './intake-model.ts'

export default function LengthStep(props: { p: Answers; set: (patch: Partial<Answers>) => void }) {
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Session length</div>
      <h1 {...sx(null, x.h)}>How long is a session?</h1>
      <p {...sx(null, x.p)}>The Coach fits the volume to the time you actually have, including rest between sets.</p>
      <div class="dw-read" aria-hidden="true">
        {toHHMM(props.p.sessionMin || 60)}
      </div>
      <HourMinuteWheel value={props.p.sessionMin || 60} onChange={(m) => props.set({ sessionMin: m })} min={10} />
      <div {...sx('ob-quick', x.quick)}>
        <For each={QUICK_MIN}>
          {(m) => (
            <button
              class={'chip nocap' + (props.p.sessionMin === m ? ' on' : '')}
              onClick={() => props.set({ sessionMin: m })}
            >
              {m} min
            </button>
          )}
        </For>
      </div>
    </>
  )
}
