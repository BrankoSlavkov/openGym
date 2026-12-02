/** @jsxImportSource @solidjs/web */
// How much of the log a proposal was based on.
import { createMemo, Show } from 'solid-js'
import { fmtDate } from '../../lib/format.ts'
import type { CoachProposalLike } from '../../lib/coach.ts'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'

export default function EvidenceLine(props: { evidence: CoachProposalLike['evidence'] }) {
  const based = createMemo(() => (props.evidence?.sessions ? props.evidence : null))
  return (
    <Show when={based()}>
      {(e) => (
        <p {...sx(null, pcard.sum)} style={{ 'font-size': 'var(--fs-footnote)' }}>
          {`Based on your last ${e().sessions} sessions`}
          {e().from ? ` · ${fmtDate(e().from)} – ${fmtDate(e().to)}` : ''}
        </p>
      )}
    </Show>
  )
}
