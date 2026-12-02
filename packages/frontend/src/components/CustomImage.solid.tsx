/** @jsxImportSource @solidjs/web */
import { createSignal, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StoredMediaProps } from './custom-media-core.ts'
import { createMediaUrl } from './create-media-url.solid.ts'
import Tile from './StoredMediaTile.solid.tsx'

export function CustomImage(props: StoredMediaProps<JSX.Element>) {
  const main = createMediaUrl(() => props.m)
  const [broken, setBroken] = createSignal(false)
  const src = () => !broken() && main.url()
  return (
    <div
      class={[props.cls, !src() && 'broken']}
      id={props.id}
      onClick={() => {
        if (!src()) {
          setBroken(false)
          main.load()
        }
      }}
    >
      <Show when={src()} fallback={<Tile />}>
        {(url) => (
          <img decoding="async" draggable={false} src={url()} alt={props.name} onError={() => setBroken(true)} />
        )}
      </Show>
      {props.toggle}
    </div>
  )
}
