// The photos and videos of a logged workout — a progress photo, a form-check clip — on the finish
// screen and in the workout's detail sheet, and the full-screen viewer they open in.
//
// The same machinery as a custom exercise's picture, on purpose: a pick runs through the same
// ingest and lands in the same local store as pending (useMediaPicker), the list is written to
// the saved workout through lib/workout-media.js (stamped, so the sync keeps the version edited
// last), the same sync uploads it and counts it as owed until the server has it, and thumbnails
// and the viewer show from the local store exactly as CustomMedia does — posters only in the
// grid, a main file only once it is opened (or made local by the sync), nothing ever loaded from
// a server URL. They are the owner's own: no Coach payload, MCP tool, plan file or "Copy as text"
// reads `media`; only the zip backup carries the files.
import * as stylex from '@stylexjs/stylex'
import { styles } from './WorkoutMedia.styles.ts'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import type { Workout } from '../lib/domain-types.ts'
import type { AddMediaResult } from '../lib/workout-media.ts'
import type { StoreState } from '../store/useStore.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { workoutMediaOf, WORKOUT_MEDIA_MAX } from '../lib/media-refs.ts'
import { addWorkoutMedia, removeWorkoutMedia } from '../lib/workout-media.ts'
import { sameWorkout } from '../lib/workout-date.ts'
import { syncMedia } from '../lib/media-sync.ts'
import { useMediaPicker } from './CustomMediaField.tsx'
import { CustomThumb, MediaView } from './CustomMedia.tsx'
import { workoutSetVideos } from '../lib/set-videos.ts'
import { openWorkoutSetVideo } from './SetVideo.tsx'
import { Button } from './ui.tsx'
import Icon from './Icon.tsx'
import { exOr } from '../lib/exercises.ts'
import { exerciseNameText } from '../lib/format.ts'

const toast = (m: string) => useUI.getState().toast(m)

// The saved record `w` stands for, as the store holds it now: another device, the date row or
// this very sheet may have written it since the caller got its copy.
const useRecord = (w: Workout) => useStore((s) => (s.S.workouts || []).find((x) => x && sameWorkout(x, w)) || null)

/** The number of photos and videos a workout shows, its sets' form videos included — for the
 *  history row's small badge. */
export const workoutMediaCount = (w: Workout) => workoutMediaOf(w).length + workoutSetVideos(w).length

/**
 * Whether a workout may be offered an Add at all, beside the picker's own reasons: signed in, the server has to say it keeps a workout's files (`media.workouts` in
 * /api/config) — one from before this feature stores an exercise's picture but its GC would sweep
 * a file only a workout names. A config not known yet (an offline start) is not that answer, and
 * a guest or a phone in local mode keeps its files on the device either way.
 */
const serverTakesWorkoutMedia = (user: StoreState['user'], config: StoreState['config']) =>
  !user || !config || !config.media || !!config.media.workouts

/**
 * The grid of a workout's photos and videos with its Add tile. `hint` adds the one-line
 * explanation shown on the finish screen while there is nothing yet. Nothing at all while there
 * is nothing to show and nothing could be added (a server that does not keep them, a browser
 * that cannot store them).
 */
export interface WorkoutMediaSectionProps {
  w: Workout
  hint?: boolean
}

export default function WorkoutMediaSection({ w, hint = false }: WorkoutMediaSectionProps) {
  const rec = useRecord(w)
  const update = useStore((s) => s.update)
  const user = useStore((s) => s.user)
  const config = useStore((s) => s.config)
  const {
    pick,
    busy,
    busyLabel,
    warning,
    note,
    storable,
    showAdd: pickerShowsAdd,
    canAdd: pickerCanAdd,
  } = useMediaPicker()
  const fileRef = useRef<HTMLInputElement>(null)
  if (!rec) return null
  const list = workoutMediaOf(rec)
  // The form videos filmed for its sets (lib/set-videos.js), after its own photos and videos:
  // they live on their sets and have their own cap, so Add's room is the workout's own.
  const setVideos = workoutSetVideos(rec)
  const room = WORKOUT_MEDIA_MAX - list.length
  const showAdd = pickerShowsAdd && serverTakesWorkoutMedia(user, config)
  const canAdd = pickerCanAdd && showAdd
  if (!list.length && !setVideos.length && !(showAdd && storable)) return null

  const onFiles = async (ev: ChangeEvent<HTMLInputElement>) => {
    const picked = [...(ev.target.files || [])]
    ev.target.value = '' // picking the same file again still fires onChange
    // Only as many as still fit go through the ingest: a batch of twelve on a phone would
    // otherwise re-encode (and store as pending) six files nothing will ever name.
    const now = useStore.getState().S.workouts?.find((x) => x && sameWorkout(x, w))
    const files = picked.slice(0, Math.max(0, WORKOUT_MEDIA_MAX - workoutMediaOf(now).length))
    let added = 0
    let full = files.length < picked.length
    for (const file of files) {
      const got = await pick(file)
      if (!got) continue
      let res: AddMediaResult | undefined
      update((s) => {
        res = addWorkoutMedia(s, w, got)
      })
      if (res === 'added') added++
      else if (res === 'full') {
        full = true
        break
      } else if (res === 'gone') {
        toast('Workout deleted')
        full = false
        break
      }
    }
    if (full) toast(`Up to ${WORKOUT_MEDIA_MAX} photos or videos per workout.`)
    // Straight up, like an exercise's picture on save: the state push waits for its debounce.
    if (added) syncMedia({ force: true })
  }

  return (
    <div className={'wmedia ' + stylex.props(styles.wmedia).className}>
      <div className="small muted wmedia-h">{'Photos & videos'}</div>
      {(list.length > 0 || setVideos.length > 0 || showAdd) && (
        <div className={'wmedia-grid ' + stylex.props(styles.wmediaGrid).className}>
          {list.map((m, i) => (
            <button
              key={m.hash}
              type="button"
              className="wmedia-item"
              data-swipe-ignore
              aria-label={`Photo or video ${i + 1} of ${list.length}`}
              onClick={() => openWorkoutMediaViewer(w, i)}
            >
              <CustomThumb ex={{ custom: true, media: m }} />
              {m.kind !== 'image' && (
                <span className="wmedia-kind">
                  <Icon name="play" />
                </span>
              )}
            </button>
          ))}
          {setVideos.map((v) => (
            <button
              key={'s' + v.m.hash}
              type="button"
              className="wmedia-item"
              data-swipe-ignore
              aria-label={`Form video: ${exerciseNameText(exOr(v.exId ?? ''))}`}
              onClick={() => openWorkoutSetVideo(rec, v)}
            >
              <CustomThumb ex={{ custom: true, media: v.m }} />
              <span className="wmedia-kind">
                <Icon name="camera" />
              </span>
            </button>
          ))}
          {showAdd && room > 0 && (
            <button type="button" className="wmedia-add" disabled={!canAdd} onClick={() => fileRef.current?.click()}>
              <Icon name={busy ? 'image' : 'plus'} />
              <span>{busy ? busyLabel : 'Add photo or video'}</span>
            </button>
          )}
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={onFiles} />
      {hint && !list.length && showAdd && (
        <div className="small dim wmedia-note">A progress photo or a form-check video, kept with this workout.</div>
      )}
      {room <= 0 && (
        <div className="small dim wmedia-note">{`Up to ${WORKOUT_MEDIA_MAX} photos or videos per workout.`}</div>
      )}
      {warning && <div className="small dim wmedia-note">{warning}</div>}
      {/* Where the files live, or why none can be added — about the ones there are, so not
        while there are none (the finish screen's hint says what the section is for). */}
      {note && list.length > 0 && <div className="small dim wmedia-note">{note}</div>}
    </div>
  )
}

/** Opens the full-screen viewer on the `index`-th photo or video of the saved workout `w`. */
export function openWorkoutMediaViewer(w: Workout, index = 0) {
  useUI.getState().openSheet((close) => <WorkoutMediaViewer w={w} index={index} close={close} />, { kind: 'viewer' })
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select, textarea, video[controls], [tabindex]:not([tabindex="-1"])'

function WorkoutMediaViewer({ w, index = 0, close }: { w: Workout; index?: number; close: () => void }) {
  const rec = useRecord(w)
  const update = useStore((s) => s.update)
  const list = workoutMediaOf(rec)
  const [i, setI] = useState(index)
  const [asking, setAsking] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const at = Math.min(i, list.length - 1)
  const m = at >= 0 ? list[at] : null
  // The last one removed here, or the workout deleted on another device: nothing left to show.
  useEffect(() => {
    if (!m) close()
  }, [!m])
  // Focus moves in on open (onto Close) and back to what opened it on the way out.
  useEffect(() => {
    const before = document.activeElement
    box.current?.querySelector('button')?.focus()
    return () => {
      if ((before instanceof HTMLElement || before instanceof SVGElement) && before.isConnected) before.focus()
    }
  }, [])
  if (!m) return null
  const go = (d: number) => {
    setAsking(false)
    setI((at + d + list.length) % list.length)
  }
  const remove = () => {
    let removed = false
    update((s) => {
      removed = removeWorkoutMedia(s, w, m.hash)
    })
    setAsking(false)
    if (removed && at >= list.length - 1) setI(Math.max(0, at - 1))
  }
  // Tab stays inside the viewer (it covers the whole screen, and the page behind is not there to
  // reach); left and right step through the list — mirrored where the language reads right to
  // left, as the arrows on screen are. A video's own controls keep the arrows while focused.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      const items = [...(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) || [])]
      const first = items[0],
        last = items.at(-1)
      if (!first || !last) return
      const inside = !!box.current?.contains(document.activeElement)
      if (e.shiftKey && (!inside || document.activeElement === first || document.activeElement === box.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault()
        first.focus()
      }
      return
    }
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || list.length < 2 || asking) return
    const tag = e.target instanceof Element ? e.target.tagName : ''
    if (tag === 'VIDEO' || tag === 'INPUT') return
    const rtl = document.documentElement.dir === 'rtl'
    e.preventDefault()
    go((e.key === 'ArrowRight') !== rtl ? 1 : -1)
  }
  return (
    <div
      className="mviewer"
      role="dialog"
      aria-modal="true"
      aria-label={'Photos & videos'}
      ref={box}
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      <div className="mviewer-bar">
        <button type="button" className="iconbtn" aria-label="Close" onClick={close}>
          <Icon name="xmark" />
        </button>
        <span className="mviewer-count" dir="ltr">
          {at + 1} / {list.length}
        </span>
        <button type="button" className="iconbtn" aria-label="Remove" onClick={() => setAsking((a) => !a)}>
          <Icon name="trash" />
        </button>
      </div>
      <div className="mviewer-stage">
        <MediaView key={m.hash} m={m} cls="exmedia viewer" name={rec?.name || ''} />
      </div>
      {asking && (
        <div className="mviewer-ask">
          <div className="mviewer-ask-t">Remove this photo or video?</div>
          <div className="mviewer-ask-b">
            <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={remove}>
              Remove
            </Button>
          </div>
        </div>
      )}
      {list.length > 1 && !asking && (
        <div className="mviewer-nav">
          <button type="button" className="iconbtn" aria-label="Previous" onClick={() => go(-1)}>
            <Icon name="chevronLeft" />
          </button>
          <button type="button" className="iconbtn" aria-label="Next" onClick={() => go(1)}>
            <Icon name="chevronRight" />
          </button>
        </div>
      )}
    </div>
  )
}
