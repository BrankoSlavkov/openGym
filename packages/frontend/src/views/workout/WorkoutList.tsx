import type { RefObject } from 'react'
import * as stylex from '@stylexjs/stylex'
import { styles } from '../Workout.styles.ts'
import type { ActiveEntry, ActiveSession } from '../../lib/domain-types.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import CircuitCard from '../../components/CircuitCard.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import ExerciseBlock from './ExerciseBlock.tsx'

// The List and Compact layouts (ActiveWorkout.tsx): every exercise of the session, one under another.
export default function WorkoutList({
  A,
  units,
  cur,
  dense,
  collapsed,
  collapseOn,
  opened,
  finished,
  setUnitOpen,
  focusUnit,
  ssTitle,
  pairAt,
  unpairAt,
  bindExRef,
  bindSetRef,
  blockProps,
  listRef,
}: {
  A: ActiveSession
  units: number[][]
  cur: number
  dense: boolean
  collapsed: Set<string>
  collapseOn: boolean
  opened: Set<string>
  finished: (u: number[]) => boolean
  setUnitOpen: (key: string, open: boolean) => void
  focusUnit: (firstIdx: number) => void
  ssTitle: (u: number[]) => string
  pairAt: (first: number, second: number) => void
  unpairAt: (idx: number) => void
  bindExRef: (entry: ActiveEntry | undefined, el: HTMLElement | null) => void
  bindSetRef: (entry: ActiveEntry | undefined, setIdx: number, el: HTMLElement | null) => void
  blockProps: (idx: number) => BlockCallbacks
  listRef: RefObject<HTMLDivElement | null>
}) {
  return (
    <div className="workout-list" data-testid="workout-list" ref={listRef}>
      {units.map((u, ui) => {
        const head = u[0] ?? 0 // a unit always has a first exercise (supersetUnits)
        const multi = u.length > 1
        const isCur = u.includes(cur)
        const isCollapsed = collapsed.has(u.join('-'))
        // Finished and tapped open again: it says it can fold back, and does on a tap.
        const reopened = collapseOn && !isCur && !isCollapsed && opened.has(u.join('-')) && finished(u)
        return (
          <section
            key={u.join('-')}
            className={'wl-unit' + (isCur ? ' cur' : '')}
            data-exidx={u[0]}
            data-unit-key={u.join('-')}
          >
            <div className={'wl-hd ' + stylex.props(styles.wlHd).className}>
              <span className="muted small">
                {multi ? `Superset ${ui + 1} / ${units.length}` : `Exercise ${ui + 1} / ${units.length}`}
              </span>
              <span className="row" style={{ gap: 6 }}>
                {/* One of each per exercise down the list, so each says which (P4): "Exercise 2 / 5: Set current". */}
                {reopened && (
                  <button
                    className="chip"
                    aria-expanded="true"
                    aria-controls={'workout-unit-' + u.join('-')}
                    aria-label={nameIn(
                      multi ? `Superset ${ui + 1} / ${units.length}` : `Exercise ${ui + 1} / ${units.length}`,
                      'Fold away',
                    )}
                    onClick={() => setUnitOpen(u.join('-'), false)}
                  >
                    Fold away
                  </button>
                )}
                {isCur ? (
                  <span className="tag acc">Current</span>
                ) : (
                  <button
                    className="chip"
                    aria-label={nameIn(
                      multi ? `Superset ${ui + 1} / ${units.length}` : `Exercise ${ui + 1} / ${units.length}`,
                      'Set current',
                    )}
                    onClick={() => focusUnit(head)}
                  >
                    Set current
                  </button>
                )}
              </span>
            </div>
            <div id={'workout-unit-' + u.join('-')}>
              {!isCollapsed && <CircuitCard unit={u} />}
              {/* One line per exercise, and the line is the way back in: a tap opens the sets again
                to fix a number, without making it the current exercise. */}
              {isCollapsed ? (
                <button
                  type="button"
                  className="wl-summary"
                  aria-expanded="false"
                  title="Show the sets"
                  onClick={() => setUnitOpen(u.join('-'), true)}
                >
                  {u.map((idx) => (
                    <span key={idx} className="row between" style={{ gap: 8 }}>
                      <span className={exerciseNameClass(exOr(A.entries[idx]?.id ?? ''))} style={{ fontWeight: 600 }}>
                        {exerciseNameFor(exOr(A.entries[idx]?.id ?? ''))}
                      </span>
                      <span className="tag acc nocap">
                        <Icon name="check" />
                        {`${A.entries[idx]?.sets?.length ?? 0} sets`}
                      </span>
                    </span>
                  ))}
                </button>
              ) : multi ? (
                <div className="ss-card">
                  <div
                    className={'ss-hd ' + stylex.props(styles.ssHd).className}
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span className="row" style={{ gap: 5 }}>
                      <Icon name="link" />
                      {ssTitle(u)}
                    </span>
                    <Button
                      size="xs"
                      variant="ghost"
                      icon="link"
                      title="Unpair"
                      aria-label={nameIn(`Superset ${ui + 1} / ${units.length}`, 'Unpair')}
                      onClick={() => unpairAt(head)}
                    >
                      Unpair
                    </Button>
                  </div>
                  {u.map((idx, k) => {
                    const entry = A.entries[idx]
                    return (
                      <div key={idx} ref={(el) => bindExRef(entry, el)} className="ss-ex" data-exidx={idx}>
                        {k > 0 && <div className={'ss-amp ' + stylex.props(styles.ssAmp).className}>+</div>}
                        <ExerciseBlock
                          entryIdx={idx}
                          compact
                          dense={dense}
                          onSetRowRef={(setIdx, el) => bindSetRef(entry, setIdx, el)}
                          {...blockProps(idx)}
                        />
                      </div>
                    )
                  })}
                </div>
              ) : (
                <ExerciseBlock
                  entryIdx={head}
                  dense={dense}
                  listed
                  onPairPrev={head > 0 ? () => pairAt(head - 1, head) : null}
                  onPairNext={head < A.entries.length - 1 ? () => pairAt(head, head + 1) : null}
                  {...blockProps(head)}
                />
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
