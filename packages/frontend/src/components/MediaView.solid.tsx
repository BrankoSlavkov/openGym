/** @jsxImportSource @solidjs/web */
import { For, Match, Show, Switch } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { reducedMotion, type MediaViewProps } from './custom-media-core.ts'
import { CustomGif } from './CustomGif.solid.tsx'
import { CustomImage } from './CustomImage.solid.tsx'
import { CustomVideo } from './CustomVideo.solid.tsx'

/** A stored photo, GIF or video. The hash keys playback state to the file. */
export function MediaView(props: MediaViewProps & { id?: string; mini?: boolean; toggle?: JSX.Element }) {
  const shared = {
    get id() {
      return props.id
    },
    get cls() {
      return props.cls ?? 'exmedia'
    },
    get name() {
      return props.name ?? ''
    },
    get mini() {
      return props.mini
    },
    get toggle() {
      return props.toggle
    },
  }
  return (
    <For each={props.m ? [props.m.hash] : []}>
      {() => (
        <Show when={props.m}>
          {(media) => (
            <Switch fallback={<CustomImage {...shared} m={media()} />}>
              <Match when={media().kind === 'video'}>
                <CustomVideo {...shared} m={media()} still={!!props.still || reducedMotion()} />
              </Match>
              <Match when={media().kind === 'gif'}>
                <CustomGif {...shared} m={media()} />
              </Match>
            </Switch>
          )}
        </Show>
      )}
    </For>
  )
}
