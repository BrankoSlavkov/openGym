/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { initialOf } from '../../lib/avatar.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { createSharedFile } from './create-shared-file.solid.ts'

const TINTS = [
  'var(--blue)',
  'var(--purple)',
  'var(--teal)',
  'var(--orange)',
  'var(--pink)',
  'var(--indigo)',
  'var(--green)',
]
const tintOf = (name?: string | null) =>
  TINTS[Array.from(String(name || '?')).reduce((n, c) => (n * 31 + (c.codePointAt(0) ?? 0)) >>> 0, 7) % TINTS.length]

export default function Face(props: { by?: { name?: string | null; avatar?: string | null } | null; size?: number }) {
  const url = createSharedFile(() => props.by?.avatar)
  const size = () => `${props.size ?? 22}px`
  return (
    <span
      {...sx(null, x.face)}
      style={{ width: size(), height: size(), background: url() ? 'none' : tintOf(props.by?.name) }}
      aria-hidden="true"
    >
      <Show when={url()} fallback={initialOf(props.by?.name || '?')}>
        <img {...sx(null, x.faceImg)} src={url()} alt="" />
      </Show>
    </span>
  )
}
