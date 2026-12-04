/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, onSettled, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StoredMediaProps } from './custom-media-core.ts'
import { createMediaUrl } from './create-media-url.solid.ts'
import Tile from './StoredMediaTile.solid.tsx'
import {
  loops,
  mediaHint,
  muteStoredVideo,
  observeStoredVideo,
  playStoredVideo,
  tapStoredVideo,
} from './custom-media-core.ts'
import { prefetchAllowed } from '../lib/media-prefetch.ts'
import Icon from './Icon.solid.tsx'

export function CustomVideo(props: StoredMediaProps<JSX.Element> & { still: boolean }) {
  const loop = createMemo(() => loops(props.m))
  const poster = createMediaUrl(() => props.m.poster)
  const main = createMediaUrl(() => props.m, prefetchAllowed)
  let box: HTMLDivElement | undefined
  let video: HTMLVideoElement | undefined
  const [visible, setVisible] = createSignal(true)
  const [asked, setAsked] = createSignal<boolean | null>(null)
  const [playing, setPlaying] = createSignal(false)
  const [broken, setBroken] = createSignal(false)
  const [open, setOpen] = createSignal(false)
  const shouldPlay = createMemo(() => visible() && (asked() ?? (loop() && !props.still)))
  const src = createMemo(() => !broken() && main.url())
  createEffect(
    () => (src() ? `${src()}|${shouldPlay()}` : null),
    (key) => {
      if (key && video) playStoredVideo(video, untrack(shouldPlay), setPlaying, () => setAsked(false))
    },
  )
  onSettled(() =>
    observeStoredVideo(box, (inView) => {
      setVisible(inView)
      // A clip with sound stays paused after leaving the screen.
      if (!inView && (!loop() || open())) setAsked((a) => (a ? false : a))
    }),
  )

  const onTap = () =>
    tapStoredVideo(
      { broken: broken(), ready: !!main.url(), loop: loop(), open: open(), shouldPlay: shouldPlay() },
      {
        retry: () => {
          setBroken(false)
          main.load()
          poster.load()
        },
        load: main.load,
        setAsked,
        setOpen,
      },
    )

  return (
    <div
      ref={(el) => (box = el)}
      class={[props.cls, (broken() || (!main.url() && !poster.url())) && 'broken']}
      id={props.id}
      onClick={onTap}
    >
      <Show
        when={src()}
        fallback={
          <Show when={!broken() && poster.url()} fallback={<Tile />}>
            {(url) => <img decoding="async" draggable={false} src={url()} alt={props.name} />}
          </Show>
        }
      >
        {(url) => (
          <video
            ref={(el) => {
              video = el
              if (untrack(() => !open())) muteStoredVideo(el)
            }}
            src={url()}
            poster={poster.url() || undefined}
            playsinline
            loop={loop() && !open()}
            controls={open()}
            muted={!open()}
            preload={loop() ? 'auto' : 'metadata'}
            aria-label={props.name}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setBroken(true)}
          />
        )}
      </Show>
      {props.toggle}
      <Show when={!props.mini && !broken() && !(open() && main.url())}>
        <span class="gifhint">
          <Icon name={playing() ? 'pause' : 'play'} />
          {mediaHint(playing(), !main.url() && main.status() === 'loading')}
        </span>
      </Show>
    </div>
  )
}
