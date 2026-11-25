import * as stylex from '@stylexjs/stylex'
import { fmtDate, isoOf } from '../../lib/format.ts'
import { Row } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { logViewOf } from './proposal-data.ts'
import ProposalDetail from './ProposalDetail.tsx'
import type { ProfileState } from '../../store/useStore.ts'
import type { OpenSheet } from './types.ts'

/** Every proposal ever made, newest first. Nothing the Coach said is gone after a decision. */
export default function HistorySheet({
  S,
  close,
  openSheet,
}: {
  S: ProfileState
  close: () => void
  openSheet: OpenSheet
}) {
  const log = [...(S.coach?.log || [])].reverse()
  const icon: Record<string, [string, string] | undefined> = {
    create: ['clipboard', 'var(--indigo)'],
    review: ['sparkles', 'var(--acc)'],
    debrief: ['checkCircle', 'var(--green)'],
    revert: ['reset', 'var(--blue)'],
    adapt: ['dumbbell', 'var(--orange)'],
  }
  return (
    <div {...stylex.props(cc.menu)}>
      <h3>Everything the Coach proposed</h3>
      {!log.length && (
        <div {...sx(null, cc.empty)}>
          Nothing yet. Every plan, suggestion and debrief will be kept here, whether you said yes or no.
        </div>
      )}
      <div className="sect-b">
        {log.map((logged) => {
          const e = logViewOf(logged)
          const [ic, tint] = icon[e.kind ?? ''] || ['sparkles', 'var(--acc)']
          const n = e.decisions.length
          const acc = e.decisions.filter((d) => d.status === 'accepted').length
          const title =
            e.kind === 'create'
              ? (e.bundle?.name || 'Coach plan') + (e.iteration > 1 ? ` · ${`Revision ${e.iteration}`}` : '')
              : e.kind === 'debrief'
                ? `Debrief: ${e.workout.name || 'Workout'}` + (e.score != null ? ` · ${e.score}/10` : '')
                : e.kind === 'revert'
                  ? 'Reverted the last Coach changes.'
                  : n === 1
                    ? `${n} suggestion`
                    : `${n} suggestions`
          const sub =
            fmtDate(isoOf(new Date(e.at ?? 0))) +
            ' · ' +
            (e.kind === 'debrief'
              ? String(e.summary || '').slice(0, 60)
              : e.dismissed
                ? 'Declined'
                : e.kind === 'create'
                  ? 'Imported'
                  : e.kind === 'revert'
                    ? ''
                    : `${acc} accepted · ${n - acc} declined`)
          return (
            <Row
              key={e.id}
              icon={ic}
              iconTint={tint}
              title={title}
              subtitle={sub}
              accessory="chevron"
              onClick={() => {
                close()
                openSheet(() => <ProposalDetail entry={logged} S={S} />)
              }}
            />
          )
        })}
      </div>
      <div style={{ height: 10 }} />
    </div>
  )
}
