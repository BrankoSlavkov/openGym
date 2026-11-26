/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import type { MediaRef } from '../../lib/domain-types.ts'
import type { containRect } from '../../lib/camera-frame.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../PhotoCamera.styles.ts'
import { createProgressMediaUrl } from '../progress-media-url.solid.ts'

type Rect = ReturnType<typeof containRect>

export default function CameraOverlay(props: { m: MediaRef; rect: Rect; opacity: number }) {
  const url = createProgressMediaUrl(() => props.m)
  return (
    <Show when={props.rect.w > 0 && url()}>
      {(src) => (
        <img
          {...sx('pc-ghost', styles.pcGhost)}
          src={src()}
          alt=""
          draggable={false}
          style={{
            left: props.rect.x + 'px',
            top: props.rect.y + 'px',
            width: props.rect.w + 'px',
            height: props.rect.h + 'px',
            opacity: props.opacity,
          }}
        />
      )}
    </Show>
  )
}
