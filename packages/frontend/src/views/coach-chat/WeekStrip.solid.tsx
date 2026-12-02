/** @jsxImportSource @solidjs/web */
import { createMemo, For } from 'solid-js'
import { DAYS, weekOrder } from '../../lib/format.ts'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'

// In the order the week is set to start on (Settings), like the Plan's own week.
export default function WeekStrip(props: { days: ReadonlySet<number>; ws: number }) {
  const order = createMemo(() => weekOrder(props.ws))
  return (
    <div {...sx(null, pcard.week)}>
      <For each={order()}>
        {(d) => (
          <div {...sx(['pcard-wd', props.days.has(d) && 'on'], pcard.wd, props.days.has(d) && pcard.wdOn)}>
            {DAYS[d]}
          </div>
        )}
      </For>
    </div>
  )
}
