import * as stylex from '@stylexjs/stylex'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { failureTitle, rel } from './coach-text.ts'
import type { CoachAdmin } from './types.ts'

// Jobs today, the last success and failure, and the recent jobs: counts and outcomes only.
export default function ActivityFold({ d }: { d: CoachAdmin }) {
  return (
    <details {...sx(null, adm.fold, stylex.defaultMarker())}>
      <summary {...sx(null, adm.foldSummary)}>
        Activity <Icon name="chevronRight" {...sx(null, adm.chev)} />
      </summary>
      <div {...sx(null, adm.foldBody)}>
        <div className="tiles" style={{ textAlign: 'start', marginBottom: 10 }}>
          <div className="tile">
            <div className="l">Jobs today</div>
            <div className="v v-sm">{d.jobsToday}</div>
          </div>
          <div className="tile">
            <div className="l">Last success</div>
            <div className="v" style={{ fontSize: 'var(--fs-footnote)' }}>
              {rel(d.lastSuccess?.at)}
            </div>
          </div>
        </div>
        {d.lastError && (
          <>
            <div {...sx(null, adm.groupTitle)}>Last failure</div>
            <div {...sx('adm-result bad', adm.result, adm.resultBad)} style={{ marginTop: 0, marginBottom: 10 }}>
              <b {...sx(null, adm.resultTitle)}>{failureTitle(d.lastError.errorClass)}</b>
              {d.lastError.detail ? <span className="small">{d.lastError.detail}</span> : null}
              <div className="dim" style={{ fontSize: 'var(--fs-caption2)', marginTop: 4 }}>
                {rel(d.lastError.at)}
              </div>
            </div>
          </>
        )}
        <div {...sx(null, adm.groupTitle)}>Recent jobs</div>
        {d.recent?.length ? (
          <div {...sx('adm-log', adm.log)}>
            {d.recent.slice(0, 10).map((e, i) => (
              <div key={i} {...sx('adm-log-row', adm.logRow)}>
                <span>
                  {e.kind === 'create' ? 'Plan' : 'Review'}
                  {e.trigger === 'scheduled' ? ' · scheduled' : ''} ·{' '}
                  <span
                    style={{
                      color:
                        e.outcome === 'failed'
                          ? 'var(--red)'
                          : e.outcome === 'ready'
                            ? 'var(--acc-ink)'
                            : 'var(--label-2)',
                    }}
                  >
                    {e.outcome}
                  </span>
                  {e.ms ? ' · ' + Math.round(e.ms / 1000) + ' s' : ''}
                </span>
                <span {...sx(null, adm.when)}>{rel(e.at)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div {...sx(null, adm.empty)}>No jobs yet.</div>
        )}
        <div {...sx(null, adm.hint)} style={{ margin: '8px 0 0' }}>
          Counts and outcomes only. What people asked the Coach, and what it answered, is never shown here.
        </div>
      </div>
    </details>
  )
}
