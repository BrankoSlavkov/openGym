// Shows how hard a cardio set felt. The caller opens the effort picker on tap.
import { createMemo } from 'solid-js'
import Icon from './Icon.tsx'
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
