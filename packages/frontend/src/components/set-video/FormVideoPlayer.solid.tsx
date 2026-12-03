/** @jsxImportSource @solidjs/web */
// One form video, playing, in Solid (migration-plan.md, E1; the React FormVideoPlayer in SetVideo.tsx
// stays for the React workout until E3): muted, looping, inline, with the browser's controls, a 0.5x
// switch to see the bottom of a squat, and full screen on a tap. `onRemove` adds a Remove (asked once
// more), `onRefilm` a Film again. Files show from the local store only (createMediaUrl, which lets the
// object URL go when the player leaves); a video kept on the phone that filmed it is never asked for.
import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from 'solid-js'
import type { MediaRef } from '../../lib/domain-types.ts'
import { fmtClip } from '../../lib/media-refs.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../SetVideo.styles.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { createMediaUrl } from '../create-media-url.solid.ts'
import { fullScreen, mute, playerMessage, SPEEDS, speedText, stageRatio } from './set-video-core.ts'

export interface FormVideoPlayerProps {
  m: MediaRef
  label?: string
  onRemove?: () => void
  onRefilm?: () => void
  compact?: boolean
}

export default function FormVideoPlayer(props: FormVideoPlayerProps) {
  const elsewhere = createMemo(() => props.m.local === true)
  const main = createMediaUrl(
    () => props.m,
    () => !elsewhere(),
  )
  const poster = createMediaUrl(
    () => props.m.poster || null,
    () => !elsewhere(),
  )
  let video: HTMLVideoElement | undefined
  const [rate, setRate] = createSignal(1)
  const [asking, setAsking] = createSignal(false)
  createEffect(
    () => rate() + '|' + (main.url() ?? ''),
    () => {
      if (video) video.playbackRate = rate()
    },
  )
  const ratio = createMemo(() => stageRatio(props.m))
  return (
    <div class={['fv-player', { compact: !!props.compact }]}>
      <div class="fv-stage" style={{ 'aspect-ratio': String(ratio()), '--fv-r': String(ratio()) }}>
        <Switch
          fallback={
            <div {...sx('fv-x', styles.fvX)}>
              <Icon name="play" />
            </div>
          }
        >
          <Match when={main.url()}>
            {(src) => (
              <video
                ref={(el) => {
                  video = el
                  mute(el)
                  el.playbackRate = rate()
                }}
                src={src()}
                poster={poster.url() || undefined}
                playsinline
                autoplay
                loop
                controls
                muted
                preload="auto"
                aria-label={props.label || 'Form video'}
              />
            )}
          </Match>
          <Match when={poster.url()}>{(src) => <img src={src()} alt="" draggable={false} />}</Match>
        </Switch>
        <Show when={!main.url()}>
          <div
            {...sx('fv-msg', styles.fvMsg)}
            onClick={() => {
              if (!elsewhere()) main.load()
            }}
          >
            {playerMessage(elsewhere(), false, main.status())}
          </div>
        </Show>
      </div>
      <div {...sx('fv-bar', styles.fvBar)}>
        <div {...sx('fv-speed', componentStyles.fvSpeed)} role="group" aria-label="Playback speed">
          <For each={SPEEDS}>
            {(r) => (
              <button
                type="button"
                class={['chip', { on: rate() === r }]}
                aria-pressed={rate() === r ? 'true' : 'false'}
                onClick={() => setRate(r)}
                dir="ltr"
              >
                {speedText(r)}
              </button>
            )}
          </For>
        </div>
        <Show when={props.m.dur != null}>
          <span class="small dim" dir="ltr">
            {fmtClip(props.m.dur)}
          </span>
        </Show>
        <span style={{ flex: 1 }} />
        <Show when={props.onRefilm}>
          <button
            type="button"
            class="iconbtn"
            aria-label="Film again"
            title="Film again"
            onClick={() => props.onRefilm?.()}
          >
            <Icon name="camera" />
          </button>
        </Show>
        <Show when={props.onRemove}>
          <button
            type="button"
            class="iconbtn"
            aria-label="Remove video"
            title="Remove video"
            onClick={() => setAsking((a) => !a)}
          >
            <Icon name="trash" />
          </button>
        </Show>
        <button
          type="button"
          class="iconbtn"
          aria-label="Full screen"
          title="Full screen"
          disabled={!main.url()}
          onClick={() => fullScreen(video)}
        >
          <Icon name="expand" />
        </button>
      </div>
      <Show when={asking()}>
        <div {...sx('fv-ask', componentStyles.fvAsk)}>
          <span>Remove this video?</span>
          <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setAsking(false)
              props.onRemove?.()
            }}
          >
            Remove
          </Button>
        </div>
      </Show>
    </div>
  )
}
