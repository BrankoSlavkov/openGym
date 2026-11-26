/** @jsxImportSource @solidjs/web */
import { createSignal, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtDate, todayISO } from '../../lib/format.ts'
import { removeWorkoutMedia, restoreWorkoutMedia } from '../../lib/workout-media.ts'
import { removeDayPhoto, restoreDayPhoto, moveProgressPhoto, serverTakesDayPhotos } from '../../lib/day-photos.ts'
import { sameWorkout } from '../../lib/workout-date.ts'
import { MediaView } from '../../shell/react-parts.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { datePickerSheet } from '../../components/DateField.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import type { ProgressPhotoEntry } from './photo-gallery-model.ts'

const toast = (message: string) => useUI.getState().toast(message)

// A photo full size, with a way to remove it (#558): it comes off the workout it belongs to,
// exactly as the workout's own photo viewer takes it off (lib/workout-media.js), and the file is
// left to the media clean-up like there. An Undo puts it back where it was. Its day can be
// changed too (#940): it moves by the rule a new photo goes by (lib/day-photos.js
// moveProgressPhoto), and the viewer closes, since the photo may now be another entry.
export default function PhotoView(props: { p: ProgressPhotoEntry; close: () => void }) {
  const [asking, setAsking] = createSignal(false)
  const remove = () => {
    const p = props.p
    const st = useStore.getState()
    if (p.day) {
      const entry = st.S.dayPhotos?.[p.m.hash]
      let removed = false
      st.update((s) => {
        removed = removeDayPhoto(s, p.m.hash)
      })
      props.close()
      if (removed)
        useUI.getState().toast('Photo removed', {
          action: 'Undo',
          onAction: () =>
            useStore.getState().update((s) => {
              restoreDayPhoto(s, p.m.hash, entry)
            }),
        })
      return
    }
    const rec = (st.S.workouts || []).find((w) => w && sameWorkout(w, p.w)) || p.w
    const at = Array.isArray(rec?.media) ? rec.media.findIndex((x) => x && x.hash === p.m.hash) : -1
    const ref = at >= 0 ? rec?.media?.[at] : p.m
    let removed = false
    st.update((s) => {
      removed = removeWorkoutMedia(s, p.w, p.m.hash)
    })
    props.close()
    if (!removed) return
    useUI.getState().toast('Photo removed', {
      action: 'Undo',
      onAction: () =>
        useStore.getState().update((s) => {
          restoreWorkoutMedia(s, p.w, ref, at)
        }),
    })
  }
  const redate = () => {
    const p = props.p
    datePickerSheet({
      value: p.d,
      max: todayISO(),
      label: 'Which day is this photo from?',
      onPick: (d) => {
        const st = useStore.getState()
        const canDay = serverTakesDayPhotos(st.user, st.config)
        let res: ReturnType<typeof moveProgressPhoto> | undefined
        st.update((s) => {
          res = moveProgressPhoto(s, p, d, { canDay })
        })
        if (res === 'workout' || res === 'day') {
          props.close()
          toast(`Moved to ${fmtDate(d, true, true)}`)
        } else if (res === 'no-room')
          toast('Your server keeps photos only on days with a workout. An update lets it keep them for any day.')
      },
    })
  }
  return (
    <div class="mviewer" role="dialog" aria-modal="true" aria-label="Photo">
      <div class="mviewer-bar">
        <button type="button" class="iconbtn" aria-label="Close" onClick={() => props.close()}>
          <Icon name="xmark" />
        </button>
        <button type="button" class="mviewer-count pp-redate" aria-label="Change the day" onClick={redate}>
          {fmtDate(props.p.d, true, true)} <Icon name="pencil" />
        </button>
        <button type="button" class="iconbtn" aria-label="Remove" onClick={() => setAsking((a) => !a)}>
          <Icon name="trash" />
        </button>
      </div>
      <div class="mviewer-stage">
        <ReactIsland component={MediaView} props={{ m: props.p.m, cls: 'exmedia viewer' }} />
      </div>
      <Show when={asking()}>
        <div class="mviewer-ask">
          <div class="mviewer-ask-t">Remove this photo or video?</div>
          <div class="mviewer-ask-b">
            <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={remove}>
              Remove
            </Button>
          </div>
        </div>
      </Show>
    </div>
  )
}
