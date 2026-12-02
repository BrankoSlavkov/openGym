/** @jsxImportSource @solidjs/web */
// Every proposal ever made, newest first. Nothing the Coach said is gone after a decision.
import * as stylex from '@stylexjs/stylex'
import { For, Show, untrack } from 'solid-js'
import type { ProfileState } from '../../store/useStore.ts'
import { openCoachSheet } from '../../components/coach/coach-sheet.solid.tsx'
import { Row } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { historyRow } from './log-words.ts'
import { logViewOf } from './proposal-data.ts'
import ProposalDetail from './ProposalDetail.solid.tsx'

/** `S`: the profile when the sheet was opened. */
export default function HistorySheet(props: { S: ProfileState; close: () => void }) {
  const rows = untrack(() =>
    [...(props.S.coach?.log || [])].reverse().map((logged) => ({ logged, row: historyRow(logViewOf(logged)) })),
  )
  return (
    <div {...stylex.attrs(cc.menu)}>
      <h3>Everything the Coach proposed</h3>
      <Show when={!rows.length}>
        <div {...sx(null, cc.empty)}>
          Nothing yet. Every plan, suggestion and debrief will be kept here, whether you said yes or no.
        </div>
      </Show>
      <div class="sect-b">
        <For each={rows}>
          {({ logged, row }) => (
            <Row
              icon={row.icon}
              iconTint={row.tint}
              title={row.title}
              subtitle={row.subtitle}
              accessory="chevron"
              onClick={() => {
                const S = props.S
                props.close()
                openCoachSheet(() => <ProposalDetail entry={logged} S={S} />)
              }}
            />
          )}
        </For>
      </div>
      <div style={{ height: '10px' }} />
    </div>
  )
}
