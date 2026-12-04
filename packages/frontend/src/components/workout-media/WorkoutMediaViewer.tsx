/** @jsxImportSource @solidjs/web */
// The full-screen viewer a logged workout's photos and videos open in, in Solid (migration-plan.md,
// E1; was WorkoutMediaViewer in WorkoutMedia.tsx): one at a time from the local store (MediaView),
// a Remove that asks once more, and the arrows and Tab kept inside (workout-media-core.ts viewerKey).
import { createEffect, createMemo, createSignal, onSettled, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { workoutMediaOf } from '../../lib/media-refs.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { MediaView } from '../MediaView.solid.tsx'
import { recordOf, removePicked, viewerKey } from './workout-media-core.ts'

function WorkoutMediaViewer(props: { w: Workout; index?: number; close: () => void }) {
  const workouts = useStore.select((s) => s.S.workouts)
  const rec = createMemo(() => recordOf(workouts(), props.w))
  const list = createMemo(() => workoutMediaOf(rec()))
  const [i, setI] = createSignal(untrack(() => props.index ?? 0))
  const [asking, setAsking] = createSignal(false)
  let box: HTMLDivElement | undefined
  const at = createMemo(() => Math.min(i(), list().length - 1))
  const m = createMemo(() => (at() >= 0 ? (list()[at()] ?? null) : null))
  // The last one removed here, or the workout deleted on another device: nothing left to show.
  createEffect(
    () => !m(),
    (gone) => {
      if (gone) props.close()
    },
  )
  // Focus moves in on open (onto Close) and back to what opened it on the way out.
  onSettled(() => {
    const before = document.activeElement
    box?.querySelector('button')?.focus()
    return () => {
      if ((before instanceof HTMLElement || before instanceof SVGElement) && before.isConnected) before.focus()
    }
  })
  const go = (d: number) => {
    setAsking(false)
    setI((at() + d + list().length) % list().length)
  }
  const remove = () => {
    const media = m()
    if (!media) return
    const last = at() >= list().length - 1
    const removed = removePicked(props.w, media.hash)
    setAsking(false)
    if (removed && last) setI(Math.max(0, at() - 1))
  }
  return (
    <Show when={m()}>
      {(media) => (
        <div
          class="mviewer"
          role="dialog"
          aria-modal="true"
          aria-label={'Photos & videos'}
          ref={(el) => (box = el)}
          tabindex={-1}
          onKeyDown={(e) => viewerKey(e, box, list().length, asking(), go)}
        >
          <div class="mviewer-bar">
            <button type="button" class="iconbtn" aria-label="Close" onClick={() => props.close()}>
              <Icon name="xmark" />
            </button>
            <span class="mviewer-count" dir="ltr">
              {at() + 1} / {list().length}
            </span>
            <button type="button" class="iconbtn" aria-label="Remove" onClick={() => setAsking((a) => !a)}>
              <Icon name="trash" />
            </button>
          </div>
          <div class="mviewer-stage">
            <MediaView m={media()} cls="exmedia viewer" name={rec()?.name || ''} />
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
          <Show when={list().length > 1 && !asking()}>
            <div class="mviewer-nav">
              <button type="button" class="iconbtn" aria-label="Previous" onClick={() => go(-1)}>
                <Icon name="chevronLeft" />
              </button>
              <button type="button" class="iconbtn" aria-label="Next" onClick={() => go(1)}>
                <Icon name="chevronRight" />
              </button>
            </div>
          </Show>
        </div>
      )}
    </Show>
  )
}

/** Opens the full-screen viewer on the `index`-th photo or video of the saved workout `w`. */
export const openWorkoutMediaViewer = (w: Workout, index = 0) =>
  openSolidSheet((close) => <WorkoutMediaViewer w={w} index={index} close={close} />, { kind: 'viewer' })
