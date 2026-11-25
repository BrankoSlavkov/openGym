import { fmtNum, fmtDate } from '../../lib/format.ts'
import type { ExerciseProgress } from './use-exercise-progress.ts'

// The line under the Exercise progress chart (what it plots, the best) and the notes under it.
export default function ExerciseNotes({ x }: { x: ExerciseProgress }) {
  const {
    hd,
    exFrom,
    XS,
    curCardio,
    curTimed,
    repsOnly,
    exUnit,
    exBest,
    e1Best,
    showEff,
    maxBest,
    perSet,
    relUsed,
    relPts,
    onRel,
    onSets,
    onE1,
    onEff,
    onMax,
    rangeTooShort,
  } = x
  return (
    <>
      <div className="small ex-cap">
        <span className="dim">
          {onSets
            ? perSet?.metric === 'reps'
              ? 'Reps in each working set, one line per set number'
              : 'Estimated 1RM of each working set, one line per set number'
            : onRel
              ? relUsed === 'top'
                ? 'Heaviest set as a share of body weight, per workout'
                : 'Estimated 1RM as a share of body weight, per workout'
              : onMax
                ? 'Most reps in a Max set per workout'
                : onEff
                  ? 'Average effort per workout'
                  : onE1
                    ? 'Estimated 1RM per workout'
                    : curCardio
                      ? 'Top speed per workout'
                      : curTimed
                        ? 'Longest hold per workout'
                        : repsOnly
                          ? 'Most reps in a set per workout'
                          : 'Best set weight per workout'}
        </span>
        {onRel ? (
          <>
            {' '}
            · Best: <b>{fmtNum(Math.max(0, ...relPts.map((p) => p.y * 100)))} % BW</b>
          </>
        ) : onMax ? (
          <>
            {' '}
            · Best: <b>{maxBest} reps</b>
          </>
        ) : onEff || onSets ? (
          ''
        ) : (
          <>
            {' '}
            · Best:{' '}
            <b>
              {fmtNum(onE1 ? (e1Best?.est ?? 0) : exBest)} {onE1 ? XS.unit : exUnit}
            </b>
          </>
        )}
      </div>
      {onRel &&
        !rangeTooShort &&
        (() => {
          const inRange = relPts.filter((p) => p.t >= exFrom)
          const first = inRange[0],
            last = inRange[inRange.length - 1]
          if (!first || !last) return null
          return (
            <div className="small dim ex-note">
              {`Body weight over this period: ${fmtNum(first.bw) + ' ' + XS.unit} → ${fmtNum(last.bw) + ' ' + XS.unit}. Bodyweight and assisted exercises count your body weight as part of the load.`}
            </div>
          )
        })()}
      {onSets && perSet && (perSet.drop || perSet.hidden > 0) && (
        <div className="small dim ex-note">
          {perSet.drop &&
            `Where you most often drop off: set ${perSet.drop.n} (${perSet.drop.count} of ${perSet.drop.of} workouts)`}
          {perSet.drop && perSet.hidden > 0 ? ' · ' : ''}
          {perSet.hidden > 0 && `Only the first ${perSet.ns.length} sets are drawn.`}
        </div>
      )}
      {onE1 && e1Best && (
        <div className="small dim ex-note">
          {`Best estimate from ${fmtNum(e1Best.w) + ' ' + XS.unit + ' × ' + e1Best.r} on ${fmtDate(e1Best.d, true)}. An estimate, not a tested max.`}
        </div>
      )}
      {!onEff && !onE1 && !onMax && !onSets && !onRel && showEff && (
        <div className="small dim ex-note">
          {`A fuller dot means less left in the tank. The same weight at a lower ${hd} is progress the line alone doesn’t show.`}
        </div>
      )}
    </>
  )
}
