/** @jsxImportSource @solidjs/web */
// The grid of a logged workout's photos and videos with its Add tile, on the finish screen and in the
// workout's detail sheet, in Solid (migration-plan.md, E1; the React WorkoutMedia.tsx is gone). The
// rules are workout-media-core.ts. `hint` adds the one-line explanation shown on the finish screen
// while there is nothing yet. Nothing at all while there is nothing to show and nothing could be
// added (a server that does not keep them, a browser that cannot store them).
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { workoutMediaOf, WORKOUT_MEDIA_MAX } from '../../lib/media-refs.ts'
import { workoutSetVideos } from '../../lib/set-videos.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../WorkoutMedia.styles.ts'
import Icon from '../Icon.solid.tsx'
import { CustomThumb } from '../CustomThumb.solid.tsx'
import { createMediaPicker } from '../create-media-picker.solid.ts'
import { openWorkoutSetVideo } from '../set-video/SavedVideo.solid.tsx'
import { openWorkoutMediaViewer } from './WorkoutMediaViewer.solid.tsx'
import { addPickedFiles, fullText, recordOf, serverTakesWorkoutMedia } from './workout-media-core.ts'

export default function WorkoutMediaSection(props: { w: Workout; hint?: boolean }) {
  const workouts = useStore.select((s) => s.S.workouts)
  const user = useStore.select((s) => s.user)
  const config = useStore.select((s) => s.config)
  const picker = createMediaPicker()
  let fileEl: HTMLInputElement | undefined
  const rec = createMemo(() => recordOf(workouts(), props.w))
  const list = createMemo(() => workoutMediaOf(rec()))
  // The form videos filmed for its sets (lib/set-videos.ts), after its own photos and videos: they
  // live on their sets and have their own cap, so Add's room is the workout's own.
  const setVideos = createMemo(() => (rec() ? workoutSetVideos(rec()) : []))
  const room = createMemo(() => WORKOUT_MEDIA_MAX - list().length)
  const showAdd = createMemo(() => picker.showAdd() && serverTakesWorkoutMedia(user(), config()))
  const canAdd = createMemo(() => picker.canAdd() && showAdd())
  const shown = createMemo(
    () => !!rec() && (list().length > 0 || setVideos().length > 0 || (showAdd() && picker.storable())),
  )
  const onFiles = (ev: Event & { currentTarget: HTMLInputElement }) => {
    const input = ev.currentTarget
    const picked = [...(input.files || [])]
    input.value = '' // picking the same file again still fires change
    void addPickedFiles(picked, props.w, picker.pick)
  }
  return (
    <Show when={shown()}>
      <div {...sx('wmedia', styles.wmedia)}>
        <div class="small muted wmedia-h">{'Photos & videos'}</div>
        <Show when={list().length > 0 || setVideos().length > 0 || showAdd()}>
          <div {...sx('wmedia-grid', styles.wmediaGrid)}>
            <For each={list()} keyed={(m) => m.hash}>
              {(m, i) => (
                <button
                  type="button"
                  class="wmedia-item"
                  data-swipe-ignore
                  aria-label={`Photo or video ${i() + 1} of ${list().length}`}
                  onClick={() => openWorkoutMediaViewer(props.w, i())}
                >
                  <CustomThumb ex={{ custom: true, media: m() }} />
                  <Show when={m().kind !== 'image'}>
                    <span class="wmedia-kind">
                      <Icon name="play" />
                    </span>
                  </Show>
                </button>
              )}
            </For>
            <For each={setVideos()} keyed={(v) => v.m.hash}>
              {(v) => (
                <button
                  type="button"
                  class="wmedia-item"
                  data-swipe-ignore
                  aria-label={`Form video: ${exerciseNameText(exOr(v().exId ?? ''))}`}
                  onClick={() => {
                    const r = rec()
                    if (r) openWorkoutSetVideo(r, v())
                  }}
                >
                  <CustomThumb ex={{ custom: true, media: v().m }} />
                  <span class="wmedia-kind">
                    <Icon name="camera" />
                  </span>
                </button>
              )}
            </For>
            <Show when={showAdd() && room() > 0}>
              <button type="button" class="wmedia-add" disabled={!canAdd()} onClick={() => fileEl?.click()}>
                <Icon name={picker.busy() ? 'image' : 'plus'} />
                <span>{picker.busy() ? picker.busyLabel() : 'Add photo or video'}</span>
              </button>
            </Show>
          </div>
        </Show>
        <input ref={(el) => (fileEl = el)} type="file" accept="image/*,video/*" multiple hidden onChange={onFiles} />
        <Show when={props.hint && !list().length && showAdd()}>
          <div class="small dim wmedia-note">A progress photo or a form-check video, kept with this workout.</div>
        </Show>
        <Show when={room() <= 0}>
          <div class="small dim wmedia-note">{fullText}</div>
        </Show>
        <Show when={picker.warning()}>{(w) => <div class="small dim wmedia-note">{w()}</div>}</Show>
        {/* Where the files live, or why none can be added: about the ones there are, so not while
            there are none (the finish screen's hint says what the section is for). */}
        <Show when={list().length > 0 && picker.note()}>{(n) => <div class="small dim wmedia-note">{n()}</div>}</Show>
      </div>
    </Show>
  )
}
