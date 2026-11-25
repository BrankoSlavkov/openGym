import { DAYS, weekOrder } from '../../lib/format.ts'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'

// In the order the week is set to start on (Settings), like the Plan's own week.
const WeekStrip = ({ days, ws }: { days: Set<number>; ws: number }) => (
  <div {...sx(null, pcard.week)}>
    {weekOrder(ws).map((d) => (
      <div key={d} {...sx(['pcard-wd', days.has(d) && 'on'], pcard.wd, days.has(d) && pcard.wdOn)}>
        {DAYS[d]}
      </div>
    ))}
  </div>
)

export default WeekStrip
