import { Fragment } from 'react'
import { setLabel } from '../../lib/history.ts'
import { fmtDate, fmtDaysAgo, todayISO } from '../../lib/format.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import Icon from '../../components/Icon.tsx'
import { bestSetFor } from '../../lib/exercise-history.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function RefLine({ ctx }: { ctx: BlockCtx }) {
  const { S, H, entry, mode, meaning, last, update } = ctx
  // What the rows are held against (#173): the last time in this routine (#216), or the best set
  // of the exercise ever logged — after a bad day, "last time" puts the bad day on the screen as
  // the number to beat. Tapping the line switches between the two, and the choice is the
  // profile's (S.logRef), so every exercise and the next session follow it.
  const refBest = S.logRef === 'best'
  const ref = refBest ? bestSetFor(H, entry.id, mode, meaning) : last
  // An exercise logged before only in another mode (reps then, a hold today) has a last time but
  // no best set to hold today's rows against. The line stays and says so: gone, it took the
  // switch back to "Last time" with it, reachable then only from Settings or another card.
  // How long ago reads at a glance (#363): "3 days ago", counted from the session's own day, so a
  // workout logged into the past is not told its last time was "today". The date itself stays
  // in the hover title and in what a screen reader hears.
  const refLabel = refBest ? 'Best set' : 'Last time'
  const refAgo = ref ? fmtDaysAgo(ref.d ?? '', S.active?.d || todayISO()) : ''
  const refSets = ref
    ? ('set' in ref ? [ref.set] : ref.sets).map((s) => setLabel(entry.id, s, ref.target, speedUnitOf(S)))
    : []
  const refText = ref
    ? `${refLabel} (${refAgo}, ${fmtDate(ref.d, true, true)}): ` + refSets.join(', ')
    : refBest && last
      ? 'Best set: nothing logged this way yet'
      : null
  const refAction = refBest ? 'Show last time instead' : 'Show your best set instead'
  // The button's text is the reference, which says nothing about what a tap does; its name
  // carries both, the reference first as it reads on screen, then the switch.
  return refText ? (
    <button
      type="button"
      className="refline small dim"
      title={refAction}
      aria-label={`${refText}. ${refAction}`}
      onClick={() =>
        update((s) => {
          s.logRef = refBest ? 'last' : 'best'
        })
      }
    >
      <span>
        {ref ? (
          <>
            {refLabel} (
            <time dateTime={ref.d} title={fmtDate(ref.d, true, true)}>
              {refAgo}
            </time>
            ):{' '}
            {refSets.map((l, i) => (
              <Fragment key={i}>
                {i ? ', ' : ''}
                {l}
              </Fragment>
            ))}
          </>
        ) : (
          refText
        )}
      </span>
      <Icon name="history" />
    </button>
  ) : null
}
