import { planLine } from './block-lines.ts'
import type { BlockCtx } from './block-ctx.ts'

// The plan line (block-lines.ts planLine): what the rows are measured against.
export default function PlanLine({ ctx }: { ctx: BlockCtx }) {
  const text = planLine(ctx)
  if (!text) return null
  return (
    <div className="small dim planline" style={{ marginBottom: 'var(--planline-mb, 4px)' }}>
      {text}
    </div>
  )
}
