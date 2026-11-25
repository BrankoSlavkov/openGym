import { changeTitle } from '../../lib/coach.ts'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard, recapState } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { logViewOf } from './proposal-data.ts'
import ProposalDetail from './ProposalDetail.tsx'
import type { CoachLogEntry } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { OpenSheet } from './types.ts'

/** A decided proposal, folded: one line of what it was and what you did, and a way back in. */
export default function Recap({
  entry: logged,
  S,
  openSheet,
}: {
  entry: CoachLogEntry
  S: ProfileState
  openSheet: OpenSheet
}) {
  const entry = logViewOf(logged)
  const open = () => openSheet(() => <ProposalDetail entry={logged} S={S} />)
  const decisions = entry.decisions
  const acc = decisions.filter((d) => d.status === 'accepted').length
  const rej = decisions.length - acc
  const kind = entry.kind
  const eyebrow =
    kind === 'create'
      ? 'Plan'
      : kind === 'debrief'
        ? 'Workout debrief'
        : kind === 'adapt'
          ? 'For this workout'
          : 'Suggestions'
  const state: { cls: 'yes' | 'no' | 'mix'; text: string } | null =
    kind === 'debrief'
      ? null
      : entry.dismissed
        ? { cls: 'no', text: 'Declined' }
        : kind === 'create'
          ? { cls: 'yes', text: 'Imported' }
          : rej
            ? { cls: 'mix', text: `${acc} accepted · ${rej} declined` }
            : { cls: 'yes', text: `${acc} accepted` }
  const title =
    kind === 'create'
      ? entry.bundle?.name || 'Coach plan'
      : kind === 'debrief'
        ? (entry.workout.name || 'Workout') + (entry.score != null ? ` · ${entry.score}/10` : '')
        : decisions.length === 1
          ? `${decisions.length} suggestion`
          : `${decisions.length} suggestions`
  return (
    <button {...sx('recap', cc.recap)} onClick={open}>
      <div {...sx(null, cc.recapTop)}>
        <span {...sx(null, pcard.eyebrow, cc.recapEyebrow)}>{eyebrow}</span>
        {state && <span {...sx(null, recapState.base, recapState[state.cls])}>{state.text}</span>}
      </div>
      <div {...sx(null, cc.recapTitle)}>{title}</div>
      {!!entry.summary && <div {...sx(null, cc.recapSum)}>{entry.summary}</div>}
      {kind === 'review' && !!decisions.length && (
        <div {...sx(null, cc.recapChips)}>
          {decisions.slice(0, 4).map((d) => (
            <span
              key={d.id}
              {...sx(
                ['recap-chip', d.status === 'accepted' ? 'yes' : 'no'],
                cc.recapChip,
                d.status !== 'accepted' && cc.recapChipNo,
              )}
            >
              <Icon
                name={d.status === 'accepted' ? 'check' : 'xmark'}
                {...sx(null, cc.recapChipIcon, d.status === 'accepted' ? cc.recapChipIconYes : cc.recapChipIconNo)}
              />
              {changeTitle(d, S)}
            </span>
          ))}
          {decisions.length > 4 && <span {...sx('recap-chip', cc.recapChip)}>+{decisions.length - 4}</span>}
        </div>
      )}
      <div {...sx(null, cc.recapMore)}>
        Show everything
        <Icon name="chevronRight" {...sx(null, cc.recapMoreIcon)} />
      </div>
    </button>
  )
}
