import { Fragment } from 'react'
import Icon from '../../components/Icon.tsx'
import { refLine } from './block-lines.ts'
import type { BlockCtx } from './block-ctx.ts'

// "Last time" or the best set (block-lines.ts refLine); a tap switches between the two.
export default function RefLine({ ctx }: { ctx: BlockCtx }) {
  const line = refLine(ctx)
  if (!line) return null
  // The button's text is the reference, which says nothing about what a tap does; its name
  // carries both, the reference first as it reads on screen, then the switch.
  return (
    <button
      type="button"
      className="refline small dim"
      title={line.action}
      aria-label={`${line.text}. ${line.action}`}
      onClick={() =>
        ctx.update((s) => {
          s.logRef = line.refBest ? 'last' : 'best'
        })
      }
    >
      <span>
        {line.has ? (
          <>
            {line.label} (
            <time dateTime={line.d} title={line.date}>
              {line.ago}
            </time>
            ):{' '}
            {line.sets.map((l, i) => (
              <Fragment key={i}>
                {i ? ', ' : ''}
                {l}
              </Fragment>
            ))}
          </>
        ) : (
          line.text
        )}
      </span>
      <Icon name="history" />
    </button>
  )
}
