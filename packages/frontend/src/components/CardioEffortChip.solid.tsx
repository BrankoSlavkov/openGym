/** @jsxImportSource @solidjs/web */
// How hard a cardio set felt, right on the row (QOL Q5), in Solid (migration-plan.md, E1; the React
// chip, CardioEffortChip.tsx, stays for the React workout until E3). The caller opens the picker,
// so this stays a plain button with no sheet of its own.
import { createMemo } from 'solid-js'
import Icon from './Icon.solid.tsx'
import { cardioEffortView } from './workout-pieces/cardio-effort-core.ts'

export default function CardioEffortChip(props: {
  value?: number | null
  onOpen: (e: MouseEvent) => void
  disabled?: boolean
  class?: string
}) {
  const v = createMemo(() => cardioEffortView(props.value))
  return (
    <button
      type="button"
      class={['cardio-eff', { on: v().rated }, props.class]}
      disabled={!!props.disabled}
      style={v().tint ? { '--eff': v().tint ?? undefined } : undefined}
      aria-label={v().label}
      onClick={(e) => props.onOpen(e)}
    >
      <Icon name="gauge" />
      {v().text}
    </button>
  )
}
