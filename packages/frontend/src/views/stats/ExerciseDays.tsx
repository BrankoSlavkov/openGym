import { styles } from '../Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { setLabel } from '../../lib/history.ts'
import { fmtNum, fmtDate } from '../../lib/format.ts'
import { exerciseHistorySheet } from '../../sheets.tsx'
import { toScale, rirOf } from '../../lib/effort.ts'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import type { ExerciseProgress } from './use-exercise-progress.ts'

// The table under the chart: one row a day, its top set, effort as a small tag beside it
// instead of "(RIR 3)" after every set (it wrapped on every row). The whole session is a tap
// away in the exercise's history sheet.
export default function ExerciseDays({ x, effortOn }: { x: ExerciseProgress; effortOn: boolean }) {
  const { kind, hd, curEx, exList, strip, topSetOf, speedUnit } = x
  return (
    <div className={'ex-days ' + stylex.props(styles.exDays).className} data-ex-days>
      {exList.map((p, i) => {
        const top = topSetOf(p.sets)
        const rir = top && effortOn ? rirOf(top) : null
        return (
          <div key={i} className="ex-day" {...tappable(() => exerciseHistorySheet(curEx ?? ''))}>
            <span className={'ex-day-d ' + stylex.props(styles.exDayD).className}>{fmtDate(p.d, true)}</span>
            <span className={'ex-day-s ' + stylex.props(styles.exDayS).className}>
              {top ? setLabel(curEx ?? '', strip(top), p.target, speedUnit) : ''}
            </span>
            <span className={'ex-day-e ' + stylex.props(styles.exDayE).className}>
              {rir != null && (
                <span
                  className={'ex-eff ' + stylex.props(styles.exEff).className}
                  style={{ '--m': 1 - Math.min(4, Math.max(0, rir)) / 4 }}
                >
                  {hd} {fmtNum(toScale(kind, rir) ?? 0)}
                </span>
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}
