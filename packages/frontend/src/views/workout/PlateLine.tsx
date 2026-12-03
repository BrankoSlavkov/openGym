import Icon from '../../components/Icon.tsx'
import { plateLine } from './block-lines.ts'
import type { BlockCtx } from './block-ctx.ts'

// The plates of a row (block-lines.ts plateLine), where the stack changes.
export default function PlateLine({ ctx, rowKey }: { ctx: BlockCtx; rowKey: string }) {
  const line = plateLine(ctx, rowKey)
  if (!line) return null
  return (
    <div className="plateline">
      <Icon name="plate" />
      <span>
        {line.text}
        {line.short && (
          <>
            {' '}
            · <span className="short">{line.short}</span>
          </>
        )}
      </span>
      {line.moves && <span className="moves">{line.moves}</span>}
    </div>
  )
}
