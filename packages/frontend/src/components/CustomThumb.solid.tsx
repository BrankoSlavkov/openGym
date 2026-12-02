/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, Show } from 'solid-js'
import { cleanUrl, mediaOf } from '../lib/media-refs.ts'
import { thumbnailIcon, type CustomThumbProps } from './custom-media-core.ts'
import { createMediaUrl } from './create-media-url.solid.ts'
import Icon from './Icon.solid.tsx'

export function CustomThumb(props: CustomThumbProps) {
  const media = createMemo(() => mediaOf(props.ex))
  const link = createMemo(() => (media() ? null : cleanUrl(props.ex?.url)))
  const poster = createMediaUrl(() => media()?.poster)
  const [broken, setBroken] = createSignal<string | null>(null)
  return (
    <Show
      when={broken() !== poster.url() && poster.url()}
      fallback={
        <div class="thumb thumb-x">
          <Icon name={thumbnailIcon(media(), link())} />
        </div>
      }
    >
      {(src) => (
        <img
          class="thumb"
          loading="lazy"
          decoding="async"
          draggable={false}
          src={src()}
          alt=""
          onError={() => setBroken(src())}
        />
      )}
    </Show>
  )
}
