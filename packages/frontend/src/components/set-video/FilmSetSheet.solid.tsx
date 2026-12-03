/** @jsxImportSource @solidjs/web */
// The sheet "Film this set" opens, in Solid (migration-plan.md, E1; the React one is in SetVideo.tsx,
// kept for the React workout until E3): record or pick a video for one set of the session in
// progress. The one place that says where the videos go and that they stay private.
//
// Filming is the file input every phone already knows: capture="environment" opens the camera
// straight into video, the other button the phone's videos. A picked file goes through the same
// ingest as a workout's photo (createMediaPicker) and lands in the local store as pending. Nothing
// is transcoded: the camera's own file is kept as it is, so the caps are the only bound.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { limitsFrom } from '../../lib/media-limits.ts'
import { filmsLocally, filmSecCap, type SetPlace } from '../../lib/set-videos.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../SetVideo.styles.ts'
import Icon from '../Icon.solid.tsx'
import { Button, Row, Switch } from '../ui.solid.ts'
import { createMediaPicker } from '../create-media-picker.solid.ts'
import { attachPicked, setFilmLocal } from './set-video-core.ts'

export function FilmSetSheet(props: { at: SetPlace; title: string; close: () => void }) {
  const formVideoLocal = useStore.select((s) => s.S.formVideoLocal)
  const user = useStore.select((s) => s.user)
  const config = useStore.select((s) => s.config)
  const picker = createMediaPicker()
  let cam: HTMLInputElement | undefined
  let lib: HTMLInputElement | undefined
  const sec = createMemo(() => filmSecCap(limitsFrom(config())))
  const local = createMemo(() => filmsLocally({ formVideoLocal: formVideoLocal() }, user(), config()))
  // The switch only means something where the videos would otherwise go up.
  const serverKeeps = createMemo(() => !!user() && !!config()?.media?.sets)
  const serverLacks = createMemo(() => !!user() && !!config() && !config()?.media?.sets)
  // A set video is kept here even where the server takes none (filmsLocally marks it), so only a
  // browser that cannot keep a file at all stops it. createMediaPicker's canAdd also asks the
  // server for media, which a set video does not need.
  const canAdd = createMemo(() => picker.storable() && !picker.busy())

  const onFile = async (ev: Event & { currentTarget: HTMLInputElement }) => {
    const input = ev.currentTarget
    const file = input.files && input.files[0]
    input.value = '' // picking the same file again still fires change
    if (!file) return
    const got = await picker.pick(file)
    if (got && attachPicked(props.at, got, user(), config())) props.close()
  }

  return (
    <div class="fv-sheet">
      <h3 style={{ 'margin-bottom': '4px' }}>{props.title}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        {`Film from the side with your whole body in the frame. Up to ${sec()} seconds.`}
      </div>
      <div {...sx('fv-film', styles.fvFilm)}>
        <Button
          variant="primary"
          icon={picker.busy() ? undefined : 'camera'}
          disabled={!canAdd()}
          onClick={() => cam?.click()}
        >
          {picker.busy() ? picker.busyLabel() : 'Record a video'}
        </Button>
        <Button icon="image" disabled={!canAdd()} onClick={() => lib?.click()}>
          Choose from your videos
        </Button>
      </div>
      <input ref={(el) => (cam = el)} type="file" accept="video/*" capture="environment" hidden onChange={onFile} />
      <input ref={(el) => (lib = el)} type="file" accept="video/*" hidden onChange={onFile} />
      <Show when={serverKeeps()}>
        <div class="card" style={{ padding: 0, margin: '12px 0 0' }}>
          <Row
            icon="phoneScreen"
            iconTint="var(--teal)"
            title="Keep videos on this phone only"
            subtitle={
              local()
                ? 'New set videos are not uploaded to your server.'
                : 'Set videos go to your server like your photos.'
            }
          >
            <Switch aria-label="Keep videos on this phone only" checked={local()} onChange={setFilmLocal} />
          </Row>
        </div>
      </Show>
      <Show when={serverLacks()}>
        <div class="small dim fv-note">Your server doesn’t keep set videos, so this one stays on this phone.</div>
      </Show>
      <Show when={picker.warning()}>{(w) => <div class="small dim fv-note">{w()}</div>}</Show>
      <Show when={!serverLacks() && picker.note()}>{(n) => <div class="small dim fv-note">{n()}</div>}</Show>
      <div class="small dim fv-note fv-private">
        <Icon name="lock" />
        <span>Only for you. Your videos never go to the Coach, MCP, share cards, Wrapped or PDFs.</span>
      </div>
    </div>
  )
}

/** Opens the filming sheet for set `at` ({ entry, set }) of the session in progress. */
export const filmSetSheet = (at: SetPlace, title: string) =>
  openSolidSheet((close) => <FilmSetSheet at={at} title={title} close={close} />)
