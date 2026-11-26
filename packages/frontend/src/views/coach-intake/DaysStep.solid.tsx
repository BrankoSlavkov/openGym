/** @jsxImportSource @solidjs/web */
// The schedule screen of the intake (migration-plan.md, C6; was inline in CoachIntake.tsx). Two
// questions, two groups: how many (a count), then which (weekdays, optional). Each has its own
// label, so the row of numbers never reads as dates.
import { For } from 'solid-js'
import { DAYN } from '../../lib/format.ts'
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import { styles as x } from '../CoachIntake.styles.ts'
import { withDay, withDayCount, type Answers } from './intake-model.ts'

const COUNTS = [1, 2, 3, 4, 5, 6, 7]
const WEEK = [1, 2, 3, 4, 5, 6, 0]

export default function DaysStep(props: { p: Answers; set: (patch: Partial<Answers>) => void }) {
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Schedule</div>
      <h1 {...sx(null, x.h)}>How many days a week?</h1>
      <p {...sx(null, x.p)}>Pick what you will actually keep, not the best week you can imagine.</p>
      <div {...sx('ob-group', x.group)} role="group" aria-labelledby="ob-days-l">
        <div {...sx('ob-sub', x.sub, x.subFirst)} id="ob-days-l">
          Days per week
        </div>
        <div {...sx(null, x.days)}>
          <For each={COUNTS}>
            {(n) => {
              const on = () => props.p.daysPerWeek === n
              return (
                <button
                  {...sx(['ob-day', on() && 'on'], x.day, on() && x.dayOn)}
                  aria-pressed={on() ? 'true' : 'false'}
                  onClick={() => props.set(withDayCount(props.p, n))}
                >
                  {n}
                </button>
              )
            }}
          </For>
        </div>
      </div>
      <div {...sx('ob-group', x.group)} role="group" aria-labelledby="ob-week-l">
        <div {...sx('ob-sub', x.sub, x.subFirst)} id="ob-week-l">
          Which days suit you? (optional)
        </div>
        <div {...sx(null, x.week)}>
          <For each={WEEK}>
            {(d) => {
              const on = () => props.p.preferredDays.includes(d)
              return (
                <button
                  {...sx(['ob-wd', on() && 'on'], x.wd, on() && x.wdOn)}
                  aria-pressed={on() ? 'true' : 'false'}
                  onClick={() => props.set(withDay(props.p, d))}
                >
                  {(DAYN[d] ?? '').slice(0, 2)}
                </button>
              )
            }}
          </For>
        </div>
      </div>
    </>
  )
}
