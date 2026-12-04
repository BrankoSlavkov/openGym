/** @jsxImportSource @solidjs/web */
// The checkbox (Solid; the React one is in ui.tsx).
import Icon from '../Icon.solid.tsx'

export default function Check(props: {
  checked?: boolean
  onChange: (checked: boolean) => void
  class?: string
  size?: string
  label?: string
  tour?: string
}) {
  return (
    <button
      data-tour={props.tour}
      role="checkbox"
      aria-checked={props.checked ? 'true' : 'false'}
      aria-label={props.label}
      class={['chk', { on: !!props.checked }, props.class]}
      style={props.size ? { width: props.size, height: props.size } : undefined}
      onClick={() => props.onChange(!props.checked)}
    >
      <Icon name="check" />
    </button>
  )
}
