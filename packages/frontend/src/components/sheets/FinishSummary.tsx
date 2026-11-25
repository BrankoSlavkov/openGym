import { componentStyles } from '../../sheets.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { CircuitResults } from '../CircuitCard.tsx'
import { useState } from 'react'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { exUnitOf, viewRow, shownWeight } from '../../lib/ex-unit.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { fmtNum, exerciseNameText, fmtVol, fmtDur, setsWorkCount } from '../../lib/format.ts'
import { fmtSec, sessionVolume, setsDone, setLabel, workSetsDone } from '../../lib/history.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { closeThenNav } from '../../lib/nav.ts'
import WorkoutMediaSection from '../WorkoutMedia.tsx'
import Icon from '../Icon.tsx'
import { bandText } from '../../lib/bands.ts'
import { Button } from '../ui.tsx'
import BodyMap from '../BodyMap.tsx'
import { loadOfWorkouts } from '../../lib/muscles.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { sessionPrs } from '../../lib/finish-workout.ts'
import { routineAdditions, addToRoutine } from '../../lib/session-routines.ts'
import { finishCompare, finishCardio } from '../../lib/finish-compare.ts'
import { isOn } from '../../lib/modules.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { holdsLine, type LineSet, setsLine } from './shared/sets-line.ts'
import { S, ui, updateGet } from './shared/store.ts'
import { shareWorkoutSheet } from './WorkoutDetailSheet.tsx'

const TREND: Record<number, [icon: string, color: string]> = {
  1: ['arrowUp', 'var(--green)'],
  0: ['minus', 'var(--text-2)'],
  [-1]: ['arrowDown', 'var(--orange)'],
}
function LastAndNext({ st, w }: { st: ProfileState; w: Workout }) {
  const rows = finishCompare(st, w)
  if (!rows.length) return null
  const nextWord = {
    up: 'step up',
    hold: 'same again',
    down: 'lighter',
    deload: 'deload',
    shorter: 'shorter',
  }
  // One line for what was lifted and what was held: an exercise done both ways shows both.
  const line = (
    id: string,
    sets: readonly LineSet[] | null | undefined,
    holds: readonly LineSet[] | null | undefined,
  ) =>
    [
      sets?.length
        ? setsLine(
            sets.map((x) => viewRow(st, id, x)),
            exUnitOf(st, id),
          )
        : '',
      holds?.length
        ? holdsLine(
            holds.map((x) => viewRow(st, id, x)),
            exUnitOf(st, id),
          )
        : '',
    ]
      .filter(Boolean)
      .join('  ·  ')
  return (
    <div style={{ textAlign: 'start', marginBottom: 14 }}>
      <h4 className="sec">Last time and next time</h4>
      <div className="list">
        {rows.map((row) => {
          const ex = EXIDX[row.id]
          const tr = row.trend == null ? null : TREND[row.trend]
          return (
            <div key={row.id} className="item" style={{ display: 'block' }}>
              <div className="row between" style={{ gap: 8 }}>
                <span className={'tt ' + exerciseNameClass(ex)} style={{ fontWeight: 600 }}>
                  {ex ? exerciseNameFor(ex) : row.id}
                </span>
                {tr ? (
                  <span
                    style={{ color: tr[1], display: 'inline-flex' }}
                    aria-label={
                      (row.trend ?? 0) > 0
                        ? 'Up on last time'
                        : (row.trend ?? 0) < 0
                          ? 'Down on last time'
                          : 'Same as last time'
                    }
                  >
                    <Icon name={tr[0]} />
                  </span>
                ) : (
                  <span className="tag nocap">First time</span>
                )}
              </div>
              <div className="small">Today: {line(row.id, row.today, row.holds)}</div>
              {(row.last || row.lastHolds) && (
                <div className="small dim">Last time: {line(row.id, row.last, row.lastHolds)}</div>
              )}
              {row.next && (
                <div className="small accent">
                  Next time:{' '}
                  {(row.next.w != null
                    ? fmtNum(shownWeight(st, row.id, row.next.w)) + ' ' + exUnitOf(st, row.id)
                    : '') +
                    (row.next.w != null && row.next.r != null ? ' × ' : '') +
                    (row.next.r != null ? row.next.r : '') +
                    (row.next.bands ? ' × ' + bandText(row.next.bands) : '')}{' '}
                  · {nextWord[row.next.kind]}
                </div>
              )}
              {row.nextHold && (
                <div className="small accent">
                  Next time:{' '}
                  {(row.nextHold.w != null
                    ? fmtNum(shownWeight(st, row.id, row.nextHold.w)) + ' ' + exUnitOf(st, row.id) + ' × '
                    : '') + fmtSec(row.nextHold.sec)}
                  {row.nextHold.side ? ' · ' + 'per side' : ''} · {nextWord[row.nextHold.kind]}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// The cardio of the session, which "Last time and next time" leaves out: minutes, speed and the
// treadmill's incline as they were logged.
function CardioDone({ st, w }: { st: ProfileState; w: Workout }) {
  const rows = finishCardio(w)
  if (!rows.length) return null
  return (
    <div style={{ textAlign: 'start', marginBottom: 14 }}>
      <h4 className="sec">Cardio</h4>
      <div className="list">
        {rows.map((row, i) => {
          const ex = EXIDX[row.id]
          return (
            <div key={i} className="item" style={{ display: 'block' }}>
              <span className={'tt ' + exerciseNameClass(ex)} style={{ fontWeight: 600 }}>
                {ex ? exerciseNameFor(ex) : row.id}
              </span>
              <div className="small">
                {row.sets.map((x) => setLabel(row.id, x, row.target, speedUnitOf(st))).join('  ·  ')}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Exercises added during a routine's session, offered to that routine for next time (#592). One
// tap adds them with today's setup; leaving the summary without it changes nothing.
type RoutineAddition = ReturnType<typeof routineAdditions>[number]
function KeepInRoutine({ additions }: { additions?: RoutineAddition[] }) {
  const [added, setAdded] = useState<Record<string, boolean>>({})
  if (!additions?.length) return null
  const keep = (a: RoutineAddition) => {
    const n = updateGet((s) =>
      addToRoutine(
        s.routines.find((r) => r.id === a.routineId),
        a.ex,
      ),
    )
    setAdded((x) => ({ ...x, [a.routineId]: true }))
    if (n) ui().toast('Routine updated')
  }
  return (
    <div style={{ textAlign: 'start', marginBottom: 14 }} data-keep-in-routine>
      <h4 className="sec">New in this workout</h4>
      {additions.map((a) => (
        <div key={a.routineId} style={{ marginBottom: 8 }}>
          <div className="small dim" style={{ marginBottom: 6 }}>
            {a.ex.map((cfg) => ((ex) => (ex ? exerciseNameText(ex) : cfg.id))(EXIDX[cfg.id])).join(', ')}
          </div>
          {added[a.routineId] ? (
            <div className="small accent row" style={{ gap: 6 }}>
              <Icon name="checkCircle" />
              <span>{`Added to “${a.name}”`}</span>
            </div>
          ) : (
            <Button icon="plusCircle" onClick={() => keep(a)}>
              {a.ex.length === 1 ? `Add it to “${a.name}”` : `Add them to “${a.name}”`}
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}

interface FinishSummaryProps {
  w: Workout
  prs: string[]
  e1prs?: ReturnType<typeof sessionPrs>['e1prs']
  additions?: RoutineAddition[]
  close: () => void
}
export function FinishSummary({ w, prs, e1prs = [], additions = [], close }: FinishSummaryProps) {
  const st = useStore((s) => s.S)
  return (
    <div style={{ textAlign: 'center', padding: '8px 0' }}>
      {/* Sticky, so the summary can be left from the top however far it has been scrolled. */}
      <div className={'fin-x ' + stylex.props(componentStyles.finX).className}>
        <button type="button" className="iconbtn" aria-label="Close" onClick={() => closeThenNav(close, '/home')}>
          <Icon name="xmark" />
        </button>
      </div>
      <div
        style={{
          fontSize: '2.75rem',
          display: 'flex',
          justifyContent: 'center',
          color: 'var(--acc-ink)',
          position: 'relative',
        }}
      >
        <Icon name="trophy" />
      </div>
      <h3 style={{ margin: '8px 0' }}>Workout complete!</h3>
      <div className="tiles fin" style={{ textAlign: 'start' }}>
        <div className="tile">
          <div className="l">Duration</div>
          <div className="v v-sm">{fmtDur(Number(w.end) - Number(w.start))}</div>
        </div>
        <div className="tile">
          <div className="l">Volume</div>
          <div className="v v-sm">{fmtVol(sessionVolume(w, st), st.unit)}</div>
        </div>
        <div className="tile wide">
          <div className="l">Sets</div>
          <div className="v v-sm">{setsWorkCount(setsDone(w), workSetsDone(w))}</div>
        </div>
        <div className="tile narrow">
          <div className="l">PRs</div>
          <div className="v v-sm">{prs.length || '–'}</div>
        </div>
      </div>
      {(prs.length > 0 || e1prs.length > 0) && (
        <div style={{ textAlign: 'start', marginBottom: 12 }}>
          {prs.map((id) => (
            <div key={id} className="small accent row" style={{ gap: 6, alignItems: 'flex-start' }}>
              <Icon name="trophy" style={{ fontSize: 'var(--fs-footnote)', marginTop: 2, flex: 'none' }} />
              <span>
                New PR:{' '}
                {((ex) => (
                  <span className={exerciseNameClass(ex)}>{ex ? exerciseNameFor(ex) : id}</span>
                ))(EXIDX[id])}
              </span>
            </div>
          ))}
          {e1prs.map((p) => (
            <div key={p.id} className="small accent row" style={{ gap: 6, alignItems: 'flex-start' }}>
              <Icon name="chartLine" style={{ fontSize: 'var(--fs-footnote)', marginTop: 2, flex: 'none' }} />
              <span>
                Best estimated 1RM:{' '}
                {((ex) => (
                  <span className={exerciseNameClass(ex)}>{ex ? exerciseNameFor(ex) : p.id}</span>
                ))(EXIDX[p.id])}{' '}
                · {fmtNum(p.est)} {st.unit}
              </span>
            </div>
          ))}
        </div>
      )}
      <CircuitResults w={w} />
      {/* Done is one tap away right under the numbers: the body map, what's next and the photo
        corner sit below it for whoever wants them, nobody has to scroll to leave (Discord). */}
      <div className={'fin-actions ' + stylex.props(componentStyles.finActions).className}>
        <Button variant="primary" onClick={() => closeThenNav(close, '/home')}>
          Nice!
        </Button>
        {/* The workout as a picture for a Story or a chat (components/ShareCard.tsx), the same
          card History's Share as image makes. */}
        {isOn(st, 'motivation') && (
          <Button
            variant="tinted"
            icon="share"
            data-fin-share
            onClick={() => shareWorkoutSheet(S().workouts.find((x) => x.id === w.id) || w)}
          >
            Share
          </Button>
        )}
      </div>
      <div style={{ height: 14 }} />
      <h4 className="sec" style={{ textAlign: 'start' }}>
        What you just trained
      </h4>
      <BodyMap load={loadOfWorkouts([w])} body={st.body} />
      <div style={{ height: 14 }} />
      <LastAndNext st={st} w={w} />
      <CardioDone st={st} w={w} />
      <KeepInRoutine additions={additions} />
      {/* The moment for a progress photo or the clip of a set: the workout is already saved, so
        what is added here goes straight onto its record. */}
      <div style={{ textAlign: 'start' }}>
        <WorkoutMediaSection w={w} hint />
      </div>
    </div>
  )
}
