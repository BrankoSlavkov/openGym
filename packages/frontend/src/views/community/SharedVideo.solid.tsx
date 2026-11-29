/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { createSharedFile } from './create-shared-file.solid.ts'
import type { SharedFile } from './community-model.ts'

export default function SharedVideo(props: { m: SharedFile }) {
  const url = createSharedFile(
    () => props.m.hash,
    () => props.m.size,
  )
  return (
    <Show when={url()} fallback={<div {...sx(null, x.video, x.picWait)} />}>
      <video {...sx(null, x.video)} src={url()} controls playsinline preload="metadata" />
    </Show>
  )
}
