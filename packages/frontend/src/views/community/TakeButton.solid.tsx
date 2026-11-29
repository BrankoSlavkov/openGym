/** @jsxImportSource @solidjs/web */
import type { SharedItem } from '../../generated/models/index.ts'
import Button from '../../components/Button.solid.tsx'
import { createTakeShared } from './create-take-shared.solid.ts'

export default function TakeButton(props: { item: SharedItem; onDone?: () => void; compact?: boolean }) {
  const [busy, take] = createTakeShared(
    () => props.item,
    () => props.onDone?.(),
  )
  return (
    <Button
      size="sm"
      variant={props.compact ? 'tinted' : 'primary'}
      disabled={busy()}
      onClick={(e) => {
        e.stopPropagation()
        void take()
      }}
      aria-label={props.compact ? `Take a copy of ${props.item.title}` : undefined}
    >
      {busy() ? 'Taking…' : props.compact ? 'Get' : 'Take a copy'}
    </Button>
  )
}
