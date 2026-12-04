/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StoredMediaProps } from './custom-media-core.ts'
import { createMediaUrl } from './create-media-url.solid.ts'
import Tile from './StoredMediaTile.solid.tsx'
import { gifFrame, mediaHint } from './custom-media-core.ts'
import Icon from './Icon.solid.tsx'
import type { MediaFail } from './media-core.ts'

export function CustomGif(props: StoredMediaProps<JSX.Element>) {
  const main = createMediaUrl(() => props.m)
  const poster = createMediaUrl(() => props.m.poster)
  const [playing, setPlaying] = createSignal(true)
  const [failed, setFailed] = createSignal<MediaFail>(null)
  const frame = createMemo(() => gifFrame(playing(), failed(), main.url(), poster.url()))
  const onTap = () => {
    if (frame().broken || failed()) {
      setFailed(null)
      setPlaying(true)
      main.load()
      poster.load()
    } else setPlaying((p) => !p)
  }
  return (
    <div class={[props.cls, frame().broken && 'broken']} id={props.id} onClick={onTap}>
      <Show when={!frame().broken && frame().src} fallback={<Tile />}>
        {(url) => (
          <img
            decoding="async"
            draggable={false}
            src={url()}
            alt={props.name}
            onError={() => setFailed(frame().showGif ? 'gif' : 'all')}
          />
        )}
      </Show>
      {props.toggle}
      <Show when={!props.mini && !frame().broken && !failed()}>
        <span class="gifhint">
          <Icon name={playing() ? 'pause' : 'play'} />
          {mediaHint(playing())}
        </span>
      </Show>
    </div>
  )
}
