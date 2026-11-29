/** @jsxImportSource @solidjs/web */
import { Show, For } from 'solid-js'
import * as stylex from '@stylexjs/stylex'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { failureTitle, rel } from './coach-text.ts'
import type { CoachAdmin } from './types.ts'

// Jobs today, the last success and failure, and the recent jobs: counts and outcomes only.
export default function ActivityFold(props: { d: CoachAdmin }) {
  return (
    <details {...sx(null, adm.fold, stylex.defaultMarker())}>
      <summary {...sx(null, adm.foldSummary)}>
        Activity <Icon name="chevronRight" {...sx(null, adm.chev)} />
      </summary>
      <div {...sx(null, adm.foldBody)}>
        <div class="tiles" style={{ 'text-align': 'start', 'margin-bottom': '10px' }}>
          <div class="tile">
            <div class="l">Jobs today</div>
            <div class="v v-sm">{props.d.jobsToday}</div>
          </div>
          <div class="tile">
            <div class="l">Last success</div>
            <div class="v" style={{ 'font-size': 'var(--fs-footnote)' }}>
              {rel(props.d.lastSuccess?.at)}
            </div>
          </div>
        </div>
        <Show when={props.d.lastError}>
          <>
            <div {...sx(null, adm.groupTitle)}>Last failure</div>
            <div
              {...sx('adm-result bad', adm.result, adm.resultBad)}
              style={{ 'margin-top': '0', 'margin-bottom': '10px' }}
            >
              <b {...sx(null, adm.resultTitle)}>{failureTitle(props.d.lastError!.errorClass)}</b>
              {props.d.lastError!.detail ? <span class="small">{props.d.lastError!.detail}</span> : null}
              <div class="dim" style={{ 'font-size': 'var(--fs-caption2)', 'margin-top': '4px' }}>
                {rel(props.d.lastError!.at)}
              </div>
            </div>
          </>
        </Show>
        <div {...sx(null, adm.groupTitle)}>Recent jobs</div>
        {props.d.recent?.length ? (
          <div {...sx('adm-log', adm.log)}>
            <For each={props.d.recent.slice(0, 10)}>
              {(e) => (
                <div {...sx('adm-log-row', adm.logRow)}>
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
              )}
            </For>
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
