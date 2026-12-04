/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { createSharedFile } from './create-shared-file.solid.ts'

export default function Pic(props: { hash: string; size?: number }) {
  const url = createSharedFile(
    () => props.hash,
    () => props.size,
  )
  return (
    <Show when={url()} fallback={<span {...sx(null, x.picWait)} />}>
      <img {...sx(null, x.picImg)} src={url()} alt="" loading="lazy" />
    </Show>
  )
}
