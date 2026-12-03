/** @jsxImportSource @solidjs/web */
// The plan line, in Solid (PlanLine.tsx is the React one; the words are block-lines.ts planLine).
import { Show } from 'solid-js'
import { planLine } from './block-lines.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function PlanLine(props: { ctx: BlockCtx }) {
  return (
    <Show when={planLine(props.ctx)}>
      {(text) => (
        <div class="small dim planline" style={{ 'margin-bottom': 'var(--planline-mb, 4px)' }}>
          {text()}
        </div>
      )}
    </Show>
  )
}
