import type { CSSProperties, MouseEventHandler } from 'react'
// How hard a cardio set felt, right on the row (QOL Q5): "Rate it" until rated, then "RPE 7"
// tinted like every other effort value. It used to live only in the set menu, where nobody found
// it. The caller opens the picker, so this stays a plain button with no sheet of its own.
import { fmtNum } from '../lib/format.ts'
import { effortColor } from '../lib/effort.ts'
import Icon from './Icon.tsx'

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
  const rated = value != null
  const tint = rated ? effortColor(10 - value) : null
  return (
    <button
      type="button"
      className={'cardio-eff' + (rated ? ' on' : '') + (className ? ' ' + className : '')}
      disabled={disabled}
      style={tint ? ({ '--eff': tint } as CSSProperties) : undefined}
      aria-label={rated ? `How hard it felt: RPE ${fmtNum(value)}` : 'Rate how hard it felt'}
      onClick={onOpen}
    >
      <Icon name="gauge" />
      {rated ? `RPE ${fmtNum(value)}` : 'Rate it'}
    </button>
  )
}
