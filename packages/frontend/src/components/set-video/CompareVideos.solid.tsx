/** @jsxImportSource @solidjs/web */
// Two dates side by side, newer first, in Solid (migration-plan.md, E1; was CompareVideos in
// SetVideo.tsx): both muted and looping, one set of controls for both (restart together, 0.5x
// together, play and pause together) so the same moment of the lift lines up.
import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { fmtDate } from '../../lib/format.ts'
import type { FormVideo } from '../../lib/set-videos.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../SetVideo.styles.ts'
import Icon from '../Icon.solid.tsx'
import { createMediaUrl } from '../create-media-url.solid.ts'
import { compareMessage, itemLabel, mute, SPEEDS, speedText, stageRatio } from './set-video-core.ts'

function CompareSide(props: { it: FormVideo; rate: number; label: string; onVideo: (el: HTMLVideoElement) => void }) {
  const elsewhere = createMemo(() => props.it.m.local === true)
  const main = createMediaUrl(
    () => props.it.m,
    () => !elsewhere(),
  )
  const poster = createMediaUrl(
    () => props.it.m.poster || null,
    () => !elsewhere(),
  )
  const ratio = createMemo(() => stageRatio(props.it.m))
  return (
    <figure {...sx('fv-side', componentStyles.fvSide)}>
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
                  props.onVideo(el)
                  mute(el)
                  el.playbackRate = props.rate
                }}
                src={src()}
                poster={poster.url() || undefined}
                playsinline
                autoplay
                loop
                muted
                preload="auto"
                aria-label={props.label}
              />
            )}
          </Match>
          <Match when={poster.url()}>{(src) => <img src={src()} alt="" draggable={false} />}</Match>
        </Switch>
        <Show when={!main.url()}>
          <div {...sx('fv-msg', styles.fvMsg)}>{compareMessage(elsewhere(), main.status())}</div>
        </Show>
      </div>
      <figcaption>
        <b>{fmtDate(props.it.d, true, true)}</b>
        <span class="dim">{props.label}</span>
      </figcaption>
    </figure>
  )
}

export function CompareVideos(props: { pair: readonly FormVideo[]; exId: string; close?: () => void }) {
  const S = useStore.select((s) => s.S)
  const videos: (HTMLVideoElement | undefined)[] = []
  const [rate, setRate] = createSignal(1)
  const [paused, setPaused] = createSignal(false)
  const each = (fn: (v: HTMLVideoElement) => void) => videos.forEach((v) => v && fn(v))
  createEffect(rate, (r) =>
    each((v) => {
      v.playbackRate = r
    }),
  )
  const restart = () =>
    each((v) => {
      v.currentTime = 0
      v.play()?.catch?.(() => {})
    })
  const toggle = () => {
    const p = !paused()
    setPaused(p)
    each((v) => {
      if (p) v.pause()
      else v.play()?.catch?.(() => {})
    })
  }
  return (
    <>
      <h3 style={{ 'margin-bottom': '10px' }}>Compare two dates</h3>
      <div {...sx('fv-compare', styles.fvCompare)}>
        <For each={props.pair}>
          {(it, i) => (
            <CompareSide
              it={it}
              rate={rate()}
              label={itemLabel(it, props.exId, S())}
              onVideo={(el) => (videos[i()] = el)}
            />
          )}
        </For>
      </div>
      <div {...sx('fv-bar', styles.fvBar)} style={{ 'justify-content': 'center' }}>
        <button type="button" class="iconbtn" aria-label="Restart both" title="Restart both" onClick={restart}>
          <Icon name="reset" />
        </button>
        <button type="button" class="iconbtn" aria-label={paused() ? 'Play both' : 'Pause both'} onClick={toggle}>
          <Icon name={paused() ? 'play' : 'pause'} />
        </button>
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
      </div>
    </>
  )
}

/** Opens Compare on two of an exercise's videos. */
export function openCompare(pair: (FormVideo | undefined)[], exId: string) {
  const [a, b] = pair
  if (pair.length !== 2 || !a || !b) return
  openSolidSheet((close) => <CompareVideos pair={[a, b]} exId={exId} close={close} />)
}
