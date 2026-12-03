/** @jsxImportSource @solidjs/web */
// One saved set video in a sheet of its own, with Remove, in Solid (migration-plan.md, E1; was
// SavedVideo in SetVideo.tsx). Opened from "Your form videos" and from a workout's photos and videos.
import { createMemo } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exOr } from '../../lib/exercises.ts'
import { fmtDate, exerciseNameText } from '../../lib/format.ts'
import { removeSavedSetVideo, type FormVideo, type WorkoutSetVideo } from '../../lib/set-videos.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import FormVideoPlayer from './FormVideoPlayer.solid.tsx'
import { itemLabel, savedItem } from './set-video-core.ts'

function SavedVideo(props: { it: FormVideo; exId: string | undefined; close: () => void }) {
  const S = useStore.select((s) => s.S)
  const label = createMemo(() => itemLabel(props.it, props.exId, S()))
  return (
    <>
      <h3 style={{ 'margin-bottom': '2px' }}>{fmtDate(props.it.d, true, true)}</h3>
      <div class="muted small" style={{ 'margin-bottom': '10px' }}>
        {exerciseNameText(exOr(props.exId ?? ''))} · {label()}
      </div>
      <FormVideoPlayer
        m={props.it.m}
        label={fmtDate(props.it.d, true, true)}
        onRemove={() => {
          useStore.getState().update((s) => {
            removeSavedSetVideo(s, props.it.w, props.it.m.hash)
          })
          props.close()
        }}
      />
    </>
  )
}

/** One saved set video in a sheet of its own. */
export const openSavedVideo = (it: FormVideo, exId: string | undefined) =>
  openSolidSheet((close) => <SavedVideo it={it} exId={exId} close={close} />)

/** Opens the set video `v` (workoutSetVideos) of the saved workout `w`, from its photos and videos. */
export function openWorkoutSetVideo(w: Workout, v: WorkoutSetVideo) {
  const it = savedItem(w, v)
  if (it) openSavedVideo(it, v.exId)
}
