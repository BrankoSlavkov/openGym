import * as stylex from '@stylexjs/stylex'
import { componentStyles } from '../Workout.styles.ts'
import AutoRunRow from '../../components/AutoRunButton.tsx'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import Media from '../../components/Media.tsx'
import WorkoutThumb from '../../components/WorkoutThumb.tsx'
import { exerciseDetailSheet, exerciseNoteSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import PlanLine from './PlanLine.tsx'
import type { BlockCtx } from './block-ctx.ts'

// The top of one exercise block (ExerciseBlock.tsx): its media, its name and ⋯, and what rides under it.
export default function ExerciseHeader({ ctx }: { ctx: BlockCtx }) {
  const {
    update,
    entry,
    entryIdx,
    ex,
    thumb,
    compact,
    dense,
    timed,
    editing,
    wc,
    exSay,
    inEx,
    several,
    openMore,
    onNoProg,
    onPairPrev,
    onPairNext,
  } = ctx
  // The slot's own note: YouTube links in it show as cards under the animation.
  const targetNotes = entry.target?.note
  return (
    <>
      {/* Animations set to Small: a thumbnail beside the name instead of a strip above it, so the
        first set is on screen without scrolling; a tap brings the full animation back. */}
      {!dense && !thumb && (
        <Media ex={ex} notes={targetNotes} key={entry.id} compact={compact} minimizable sayAs={exSay} />
      )}
      <div className="row between exhd" style={{ marginBottom: 8 }}>
        {thumb && (
          <WorkoutThumb
            ex={ex}
            dense={dense}
            sayAs={exSay}
            onExpand={
              dense
                ? () => exerciseDetailSheet(ex)
                : () =>
                    update((s) => {
                      s.gifSize = 'full'
                    })
            }
          />
        )}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: compact || dense ? 'var(--fs-body)' : 'var(--fs-title3)',
            fontWeight: 600,
            letterSpacing: '-.02em',
            lineHeight: 1.2,
          }}
          className={exerciseNameClass(ex)}
        >
          {exerciseNameFor(ex)}
        </div>
        <div className="row" style={{ gap: 2, flex: 'none' }}>
          {entry.note && (
            <button
              className="iconbtn"
              aria-label={inEx('Note')}
              title="Note"
              style={{ color: 'var(--acc-ink)' }}
              onClick={() => exerciseNoteSheet(entryIdx)}
            >
              <Icon name="note" />
            </button>
          )}
          <button className="iconbtn" aria-label={inEx('More')} title="More" onClick={openMore}>
            <Icon name="more" />
          </button>
        </div>
      </div>
      {/* Kept out of progression: by hand for this session (the ⋯ menu, with its undo right here),
        or by a deload or rehab routine, which owns that choice and offers no undo. On in every
        view, compact included: it changes what the next session is built from. */}
      {entry.noProg === true && (
        <div className={'noprog ' + stylex.props(componentStyles.noprog).className}>
          <Icon name="chartLineSlash" />
          <span>Not counted for progression</span>
          {onNoProg && (
            <button type="button" className="chip" onClick={() => onNoProg(false)}>
              Undo
            </button>
          )}
        </div>
      )}
      {/* compact view keeps the plan line: it is what the rows are measured against */}
      {dense && (
        <AutoRunRow show={timed && !editing} target={entry.target}>
          <PlanLine ctx={ctx} />
        </AutoRunRow>
      )}
      {wc.pairButtons && !compact && !dense && (onPairPrev || onPairNext) && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {onPairPrev && (
            <Button
              size="xs"
              variant="tinted"
              icon="link"
              title="Make superset with previous"
              aria-label={several ? inEx('Make superset with previous') : undefined}
              onClick={onPairPrev}
            >
              Make superset with previous
            </Button>
          )}
          {onPairNext && (
            <Button
              size="xs"
              variant="tinted"
              icon="link"
              title="Make superset with next"
              aria-label={several ? inEx('Make superset with next') : undefined}
              onClick={onPairNext}
            >
              Make superset with next
            </Button>
          )}
        </div>
      )}
    </>
  )
}
