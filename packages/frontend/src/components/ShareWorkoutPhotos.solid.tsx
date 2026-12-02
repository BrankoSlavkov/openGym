/** @jsxImportSource @solidjs/web */
import { createSignal, For, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { componentStyles, styles } from './ShareWorkout.styles.ts'
import { mediaStore } from '../lib/media-store.ts'
import { fetchToStore } from '../lib/media-sync.ts'
import { ZOOM_MAX } from '../lib/share-card.ts'
import { createProgressMediaUrl } from './progress-media-url.solid.ts'
import { Button, Slider } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import type { Photo, WorkoutPhoto } from './share-workout.ts'

function Poster(props: { file: WorkoutPhoto['file']; video: boolean }) {
  const url = createProgressMediaUrl(() => props.file)
  const [broken, setBroken] = createSignal<string | null>(null)
  return (
    <Show when={url() !== broken() && url()} fallback={<PhotoPlaceholder video={props.video} />}>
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

function PhotoPlaceholder(props: { video?: boolean }) {
  return (
    <div class="thumb thumb-x">
      <Icon name={props.video ? 'play' : 'dumbbell'} />
    </div>
  )
}

function PhotoThumb(props: { photo: WorkoutPhoto }) {
  // Match the workout thumbnail: a video may have a poster, and a still uses the neutral tile.
  return (
    <Show when={props.photo.ref.poster} fallback={<PhotoPlaceholder video={props.photo.ref.kind === 'video'} />}>
      {(poster) => <Poster file={poster()} video={props.photo.ref.kind === 'video'} />}
    </Show>
  )
}

export function ShareWorkoutPhotos(props: {
  photos: WorkoutPhoto[]
  photo: Photo | null
  zoom: number
  loading: string | null
  usePhoto: (load: () => Promise<Blob | null | undefined>, key: string) => Promise<void>
  onZoom: (zoom: number) => void
  onReset: () => void
  onRemove: () => void
}) {
  let pickRef: HTMLInputElement | undefined
  let camRef: HTMLInputElement | undefined
  const fromWorkout = (p: WorkoutPhoto) =>
    props.usePhoto(async () => {
      const here = await mediaStore.get(p.key).catch(() => null)
      if (here?.blob) return here.blob
      await fetchToStore(p.key, p.file)
      return (await mediaStore.get(p.key))?.blob
    }, p.key)
  const onFile = (ev: Event & { currentTarget: HTMLInputElement }) => {
    const file = ev.currentTarget.files?.[0]
    ev.currentTarget.value = ''
    if (file) void props.usePhoto(async () => file, 'pick')
  }

  return (
    <div class={'sharew-photo ' + sx(null, styles.sharewPhoto).class}>
      <div class="sharew-pick" role="group" aria-label="Photo">
        <For each={props.photos} keyed={(p) => p.key}>
          {(p, i) => (
            <button
              type="button"
              class={'sharew-thumb' + (props.photo?.key === p().key ? ' on' : '')}
              aria-pressed={props.photo?.key === p().key ? 'true' : 'false'}
              aria-label={`Photo ${i() + 1} of this workout`}
              disabled={!!props.loading}
              onClick={() => fromWorkout(p())}
            >
              <PhotoThumb photo={p()} />
            </button>
          )}
        </For>
        <button type="button" class="sharew-add" disabled={!!props.loading} onClick={() => pickRef?.click()}>
          <Icon name="image" />
          <span>{props.loading === 'pick' ? 'Opening…' : 'Choose photo'}</span>
        </button>
        <button type="button" class="sharew-add" disabled={!!props.loading} onClick={() => camRef?.click()}>
          <Icon name="camera" />
          <span>Take photo</span>
        </button>
      </div>
      <input ref={(el) => (pickRef = el)} type="file" accept="image/*" hidden onChange={onFile} />
      <input ref={(el) => (camRef = el)} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      {props.photo ? (
        <div class={'sharew-zoom ' + sx(null, componentStyles.sharewZoom).class}>
          <Icon name="image" class="muted" />
          <Slider
            value={props.zoom}
            min={1}
            max={ZOOM_MAX}
            step={0.01}
            onChange={(z) => props.onZoom(z)}
            ariaLabel="Zoom"
          />
          <Button variant="plain" icon="reset" onClick={() => props.onReset()} aria-label="Reset" />
          <Button variant="plain" icon="trash" onClick={() => props.onRemove()} aria-label="Remove photo" />
        </div>
      ) : null}
      <p class="small muted sharew-hint">
        {props.photo
          ? 'Drag to move it, pinch to zoom. The photo never leaves this device on its own.'
          : 'Pick one of yours. It stays on this device.'}
      </p>
    </div>
  )
}
