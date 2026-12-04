/** @jsxImportSource @solidjs/web */
import { initials, tintOf } from '../../lib/trainer-core.ts'

export function Avatar(props: {
  id: string | number | null | undefined
  name: string | null | undefined
  size?: number
}) {
  const size = () => props.size ?? 40
  return (
    <span
      class="tr-av"
      style={{
        '--tint': tintOf(props.id),
        width: `${size()}px`,
        height: `${size()}px`,
        'font-size': `${Math.round(size() * 0.38)}px`,
      }}
      aria-hidden="true"
    >
      {initials(props.name)}
    </span>
  )
}
