import type { CSSProperties, MouseEventHandler } from 'react'
// How hard a cardio set felt, right on the row (QOL Q5): "Rate it" until rated, then "RPE 7"
// tinted like every other effort value. It used to live only in the set menu, where nobody found
// it. The caller opens the picker, so this stays a plain button with no sheet of its own.
// The words are workout-pieces/cardio-effort-core.ts, shared with CardioEffortChip.solid.tsx.
import Icon from './Icon.tsx'
import { cardioEffortView } from './workout-pieces/cardio-effort-core.ts'

export default function CardioEffortChip({
  value,
  onOpen,
  disabled = false,
  className = '',
}: {
  value?: number | null
  onOpen: MouseEventHandler<HTMLButtonElement>
  disabled?: boolean
  className?: string
}) {
  const v = cardioEffortView(value)
  return (
    <button
      type="button"
      className={'cardio-eff' + (v.rated ? ' on' : '') + (className ? ' ' + className : '')}
      disabled={disabled}
      style={v.tint ? ({ '--eff': v.tint } as CSSProperties) : undefined}
      aria-label={v.label}
      onClick={onOpen}
    >
      <Icon name="gauge" />
      {v.text}
    </button>
  )
}
