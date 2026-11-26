/** @jsxImportSource @solidjs/web */
// A built-in exercise's animation, in Solid (migration-plan.md, C2; the React one is BuiltinMedia in
// Media.tsx, the rules in media-core.ts). Big and autoplaying; a tap toggles to the still frame.
// `compact` shrinks it (superset cards). `minimizable` (workout view) adds a persistent minimize or
// expand control, saved to settings (issue #12); gifSize 'off' draws nothing, like an exercise
// without media. A source that will not load hands over to the next, then the still, then a neutral
// tile that a tap tries again from.
import { createMemo, createSignal, Match, onSettled, Show, Switch } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { figureOf, imgSrc } from '../../lib/exercises.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { exerciseNameText } from '../../lib/format.ts'
import Icon from '../Icon.solid.tsx'
import {
  afterMediaError,
  afterMediaTap,
  autoplayClip,
  hasAnimation,
  mediaSource,
  mediaStart,
  type MediaPlay,
  type MediaProps,
} from '../media-core.ts'

// The clip: muted as an attribute and started by hand, and paused while it is off screen.
function Clip(props: { src: string; name: string; onError: () => void }) {
  let el: HTMLVideoElement | undefined
  onSettled(() => autoplayClip(el ?? null))
  return (
    <video
      ref={(n) => (el = n)}
      class="catvid"
      src={props.src}
      autoplay
      muted
      loop
      playsinline
      disablepictureinpicture
      aria-label={props.name}
      onError={() => props.onError()}
    />
  )
}

export default function BuiltinMedia(props: MediaProps) {
  const [play, setPlay] = createSignal<MediaPlay>(mediaStart())
  const gifSize = useStore.select((s) => s.S.gifSize)
  const body = useStore.select((s) => figureOf(s.S))
  const src = createMemo(() => mediaSource(props.ex, body(), play()))
  const mini = () => !!props.minimizable && gifSize() === 'mini'
  const name = () => exerciseNameFor(props.ex)
  const onError = () => setPlay((p) => afterMediaError(p, src()))
  const onTap = () => setPlay((p) => afterMediaTap(p, src()))
  const toggleSize = (e: MouseEvent) => {
    e.stopPropagation()
    const toFull = mini()
    useStore.getState().update((s) => {
      s.gifSize = toFull ? 'full' : 'mini'
    })
  }
  return (
    <Show when={hasAnimation(props.ex) && !(props.minimizable && gifSize() === 'off')}>
      <div
        class={['exmedia', { compact: !!props.compact, mini: mini(), broken: play().failed === 'all' }]}
        id={props.id}
        onClick={onTap}
      >
        <Switch
          fallback={
            <img
              decoding="async"
              draggable={false}
              src={src().showGif ? src().gif : imgSrc(props.ex, body())}
              alt={name()}
              onError={onError}
            />
          }
        >
          <Match when={play().failed === 'all'}>
            <div class="exmedia-x">
              <Icon name="dumbbell" />
            </div>
          </Match>
          {/* No poster: the still stands in while the clip loads. */}
          <Match when={src().showGif && src().clip}>
            {(clip) => <Clip src={clip()} name={name()} onError={onError} />}
          </Match>
        </Switch>
        {/* "Barbell Curl: Minimize" for a screen reader: the workout's header has a Minimize of its
            own, and a superset or a list view has one of these per exercise (P4). */}
        <Show when={props.minimizable}>
          <button
            class="giftoggle"
            aria-label={nameIn(props.sayAs || exerciseNameText(props.ex), mini() ? 'Expand' : 'Minimize')}
            onClick={toggleSize}
          >
            <Icon name={mini() ? 'expand' : 'minimize'} />
            {mini() ? 'Expand' : 'Minimize'}
          </button>
        </Show>
        <Show when={!mini() && !play().failed && !src().anim.still}>
          <span class="gifhint">
            <Icon name={play().playing ? 'pause' : 'play'} />
            {play().playing ? 'tap to pause' : 'tap to play'}
          </span>
        </Show>
      </div>
    </Show>
  )
}
