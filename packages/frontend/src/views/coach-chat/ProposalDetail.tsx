import { useMemo, useState } from 'react'
import * as stylex from '@stylexjs/stylex'
import { fmtDate, weekStartOf, isoOf } from '../../lib/format.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { adaptTitle } from '../../components/WorkoutCoachSheet.tsx'
import Icon from '../../components/Icon.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { sx } from '../../lib/sx.ts'
import { pcard, recapState } from '../../coach.styles.ts'
import { logViewOf } from './proposal-data.ts'
import Insights from './Insights.tsx'
import ChangeRow from './ChangeRow.tsx'
import Notes from './Notes.tsx'
import WeekStrip from './WeekStrip.tsx'
import RoutineBlock from './RoutineBlock.tsx'
import DebriefBody from './DebriefBody.tsx'
import type { CoachLogEntry } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'

/** The whole proposal, as it was, read-only. */
export default function ProposalDetail({ entry: logged, S }: { entry: CoachLogEntry; S: ProfileState }) {
  const entry = logViewOf(logged)
  const [tab, setTab] = useState(0)
  const kind = entry.kind
  const b = entry.bundle
  const r = b?.routines?.[Math.min(tab, (b?.routines?.length || 1) - 1)]
  const weekDays = useMemo(() => new Set(Object.keys(b?.week || {}).map(Number)), [b])
  return (
    <div {...stylex.props(pcard.detail)}>
      <div {...sx(null, pcard.hd)} style={{ paddingInline: 0 }}>
        <div {...sx(null, pcard.eyebrow)}>
          {kind === 'create'
            ? 'Plan'
            : kind === 'debrief'
              ? 'Workout debrief'
              : kind === 'adapt'
                ? 'For this workout'
                : 'Suggestions'}{' '}
          · {fmtDate(isoOf(new Date(entry.at ?? 0)))}
        </div>
        <h2 {...sx(null, pcard.h)}>
          {kind === 'create'
            ? b?.name || 'Coach plan'
            : kind === 'debrief'
              ? entry.workout.name || 'Workout'
              : entry.decisions.length === 1
                ? `${entry.decisions.length} suggestion`
                : `${entry.decisions.length} suggestions`}
        </h2>
        {!!entry.summary && <p {...sx(null, pcard.sum)}>{entry.summary}</p>}
        {entry.dismissed && (
          <p {...sx(null, pcard.sum)} style={{ color: 'var(--red)' }}>
            You declined this.
          </p>
        )}
        {!!entry.evidence?.sessions && (
          <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
            {`Based on your last ${entry.evidence.sessions} sessions`}
            {entry.evidence.from ? ` · ${fmtDate(entry.evidence.from)} – ${fmtDate(entry.evidence.to)}` : ''}
          </p>
        )}
      </div>

      {kind === 'review' && (
        <>
          <Insights S={S} window={entry.evidence} />
          {entry.decisions.map((d) => (
            <ChangeRow
              key={d.id}
              c={d}
              S={S}
              stale={d.status === 'stale'}
              badge={
                <span
                  {...sx(
                    null,
                    recapState.base,
                    d.status === 'accepted' ? recapState.yes : recapState.no,
                    recapState.inRow,
                  )}
                >
                  {d.status === 'accepted' ? 'Accepted' : d.status === 'stale' ? 'Expired' : 'Declined'}
                </span>
              }
            />
          ))}
          <Notes notes={entry.notes} />
        </>
      )}

      {kind === 'create' && b && (
        <>
          <WeekStrip days={weekDays} ws={weekStartOf(S)} />
          {b.routines.length > 1 && (
            <div {...sx(null, pcard.tabs)} style={{ paddingInline: 0 }}>
              {b.routines.map((x, i) => (
                <button
                  key={x.id || i}
                  {...sx(['pcard-tab', i === tab && 'on'], pcard.tab, i === tab && pcard.tabOn)}
                  onClick={() => setTab(i)}
                >
                  <Icon name={glyphOf(x.emoji)} />
                  {x.name}
                </button>
              ))}
            </div>
          )}
          {r && <RoutineBlock r={r} unit={S.unit} speedUnit={speedUnitOf(S)} />}
          <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
            {entry.rotation
              ? 'Your rotation was set to this plan.'
              : entry.scheduled
                ? 'Your week was set to this schedule.'
                : 'Imported without changing your week.'}
          </p>
        </>
      )}
      {kind === 'create' && !b && (
        <p {...sx(null, pcard.sum)}>This plan was imported before the app kept proposals; only its summary is left.</p>
      )}

      {kind === 'adapt' &&
        entry.decisions.map((d) => (
          <div key={d.id} {...sx('pcard-chg', pcard.chg)}>
            <div {...sx(null, pcard.chgBody)}>
              <div {...sx(null, pcard.chgTitle)}>
                {adaptTitle({ ...d, before: typeof d.before === 'number' ? d.before : undefined })}
              </div>
              <div {...sx(null, pcard.chgWhy)}>{d.why}</div>
            </div>
            <span
              {...sx(null, recapState.base, d.status === 'accepted' ? recapState.yes : recapState.no, recapState.inRow)}
            >
              {d.status === 'accepted' ? 'Accepted' : 'Declined'}
            </span>
          </div>
        ))}
      {kind === 'debrief' && <DebriefBody p={entry} S={S} />}
      {kind === 'revert' && <p {...sx(null, pcard.sum)}>Reverted the last Coach changes.</p>}
      <div style={{ height: 10 }} />
    </div>
  )
}
