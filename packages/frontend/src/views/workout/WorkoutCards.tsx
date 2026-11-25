import type { ReactNode, RefObject } from 'react'
import * as stylex from '@stylexjs/stylex'
import { styles } from '../Workout.styles.ts'
import type { ActiveEntry, ActiveSession } from '../../lib/domain-types.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import SwipeCards from '../../components/SwipeCards.tsx'
import { stepUnitIndex } from '../../lib/supersetFlow.ts'
import CircuitCard from '../../components/CircuitCard.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import FocusView from '../FocusView.tsx'
import ExerciseBlock from './ExerciseBlock.tsx'

// The Cards and Focus layouts (ActiveWorkout.tsx): one exercise or superset at a time.
export default function WorkoutCards({
  A,
  units,
  unit,
  unitIdx,
  cur,
  isSuperset,
  focusMode,
  skipDone,
  chipRow,
  timerKey,
  workKey,
  navigateUnit,
  ssTitle,
  pairAt,
  unpairAt,
  onPairPrev,
  onPairNext,
  selectFocusEntry,
  advanceFocusUnit,
  focusPointerEpoch,
  bindExRef,
  bindSetRef,
  blockProps,
}: {
  A: ActiveSession
  units: number[][]
  unit: number[]
  unitIdx: number
  cur: number
  isSuperset: boolean
  focusMode: boolean
  skipDone: boolean
  chipRow: ReactNode
  timerKey: string | null | undefined
  workKey: number | undefined
  navigateUnit: (direction: number) => void
  ssTitle: (u: number[]) => string
  pairAt: (first: number, second: number) => void
  unpairAt: (idx: number) => void
  onPairPrev: (() => void) | null
  onPairNext: (() => void) | null
  selectFocusEntry: (idx: number) => void
  advanceFocusUnit: () => void
  focusPointerEpoch: RefObject<number>
  bindExRef: (entry: ActiveEntry | undefined, el: HTMLElement | null) => void
  bindSetRef: (entry: ActiveEntry | undefined, setIdx: number, el: HTMLElement | null) => void
  blockProps: (idx: number) => BlockCallbacks
}) {
  return (
    <>
      {/* The chips stand in for "Exercise 2 / 5": the number is on the current chip, and the
          others say what is done and what is waiting (#323). */}
      {chipRow || (
        <div className="muted small" style={{ marginBottom: 6 }}>
          {isSuperset ? `Superset ${unitIdx + 1} / ${units.length}` : `Exercise ${unitIdx + 1} / ${units.length}`}
        </div>
      )}
      {/* A circuit's clock: one tap opens the full-screen player (components/CircuitPlayer.jsx). */}
      <CircuitCard unit={unit} />
      <SwipeCards
        index={unitIdx}
        count={units.length}
        revision={A}
        timerKey={timerKey}
        workKey={workKey}
        onNavigate={navigateUnit}
        renderPreview={(direction) => {
          // The card slid in shows what the card itself will: in the editor, no hold to start
          // and no plates to load; in a session, the progression line, or the card grows by it
          // the moment it lands. It gets the card's own wiring for that — the preview is inert,
          // so none of it can be pressed. That includes a superset's header with its Unpair, and a
          // lone exercise's "Make superset" buttons when Settings shows them: without them the
          // header's words moved over, or the card grew by a row, as it landed.
          const adjacent = units[stepUnitIndex(A.entries, units, unitIdx, direction, skipDone)] || []
          const head = adjacent[0]
          if (head === undefined) return null
          return adjacent.length > 1 ? (
            <div className="ss-card">
              <div
                className={'ss-hd ' + stylex.props(styles.ssHd).className}
                style={{ justifyContent: 'space-between' }}
              >
                <span className="row" style={{ gap: 5 }}>
                  <Icon name="link" />
                  {ssTitle(adjacent)}
                </span>
                <Button size="xs" variant="ghost" icon="link" title="Unpair" onClick={() => unpairAt(head)}>
                  Unpair
                </Button>
              </div>
              {adjacent.map((idx, k) => (
                <div key={idx} className="ss-ex" data-exidx={idx}>
                  {k > 0 && <div className={'ss-amp ' + stylex.props(styles.ssAmp).className}>+</div>}
                  <ExerciseBlock entryIdx={idx} compact {...blockProps(idx)} />
                </div>
              ))}
            </div>
          ) : (
            <ExerciseBlock
              entryIdx={head}
              onPairPrev={head > 0 ? () => pairAt(head - 1, head) : null}
              onPairNext={head < A.entries.length - 1 ? () => pairAt(head, head + 1) : null}
              {...blockProps(head)}
            />
          )
        }}
      >
        {focusMode ? (
          <FocusView
            entryIdx={cur}
            unit={unit}
            onSelectEntry={selectFocusEntry}
            onAdvanceUnit={advanceFocusUnit}
            pointerEpoch={focusPointerEpoch.current}
            onPairPrev={onPairPrev}
            onPairNext={onPairNext}
            onUnpair={() => unpairAt(cur)}
            {...blockProps(cur)}
          />
        ) : isSuperset ? (
          <div className="ss-card">
            <div className={'ss-hd ' + stylex.props(styles.ssHd).className} style={{ justifyContent: 'space-between' }}>
              <span className="row" style={{ gap: 5 }}>
                <Icon name="link" />
                {ssTitle(unit)}
              </span>
              <Button size="xs" variant="ghost" icon="link" title="Unpair" onClick={() => unpairAt(cur)}>
                Unpair
              </Button>
            </div>
            {unit.map((idx, k) => {
              const entry = A.entries[idx]
              return (
                <div key={idx} ref={(el) => bindExRef(entry, el)} className="ss-ex" data-exidx={idx}>
                  {k > 0 && <div className={'ss-amp ' + stylex.props(styles.ssAmp).className}>+</div>}
                  <ExerciseBlock
                    entryIdx={idx}
                    compact
                    onSetRowRef={(setIdx, el) => bindSetRef(entry, setIdx, el)}
                    {...blockProps(idx)}
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <ExerciseBlock entryIdx={cur} onPairPrev={onPairPrev} onPairNext={onPairNext} {...blockProps(cur)} />
        )}
      </SwipeCards>
    </>
  )
}
