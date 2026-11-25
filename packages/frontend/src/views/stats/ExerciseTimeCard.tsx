import { componentStyles } from '../Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useMemo, useState } from 'react'
import { EXIDX } from '../../lib/exercises.ts'
import { fmtDur } from '../../lib/format.ts'
import { exerciseTimeRows } from '../../lib/exercise-time.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { exerciseHistorySheet } from '../../sheets.tsx'
import { BarRow } from '../../components/StatBars.tsx'
import { Button, Segmented } from '../../components/ui.tsx'
import { rangeOptions, rangeStart } from './shared.ts'
import type { AppState } from '../../lib/domain-types.ts'

// How long each exercise takes, on average a session, from when its sets were ticked
// (lib/exercise-time.js): the rest before a set and the setup count, so it is what an exercise
// costs in a workout. Only workouts with tick times count; imported history has none.
const TIME_ROWS = 6
export function ExerciseTimeCard({ S }: { S: AppState }) {
  const [win, setWin] = useState(90)
  const [all, setAll] = useState(false)
  const rows = useMemo(() => exerciseTimeRows(S.workouts, rangeStart(win)), [S.workouts, win])
  const shown = all ? rows : rows.slice(0, TIME_ROWS)
  const max = rows[0]?.avg ?? 0
  const nameOf = (id: string) => {
    const ex = EXIDX[id]
    return ex ? exerciseNameFor(ex) : id
  }
  return (
    <div className="card" data-exercise-time>
      <h2>
        Time per exercise <span className="dim">· Average time a session, counted from when its sets were ticked.</span>
      </h2>
      <Segmented
        className="seg-range"
        of="Time per exercise"
        value={win}
        onChange={(v) => {
          setWin(v)
          setAll(false)
        }}
        options={rangeOptions()}
      />
      {rows.length ? (
        <div className={'sbar-list ' + stylex.props(componentStyles.sbarList).className}>
          {shown.map((r) => (
            <BarRow
              key={r.id}
              fill={max ? r.avg / max : 0}
              label={nameOf(r.id ?? '')}
              labelClass={exerciseNameClass(r.id ? EXIDX[r.id] : undefined)}
              value={fmtDur(Math.max(r.avg, 60000))}
              onClick={() => exerciseHistorySheet(r.id ?? '')}
            />
          ))}
        </div>
      ) : (
        <div className="muted small">No timed sets in this period.</div>
      )}
      {rows.length > TIME_ROWS && (
        <Button
          className="sbar-more"
          trailingIcon={all ? 'chevronUp' : 'chevronDown'}
          aria-expanded={all}
          aria-label={nameIn('Time per exercise', all ? 'Show less' : 'Show more')}
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Show less' : 'Show more'}
        </Button>
      )}
    </div>
  )
}
