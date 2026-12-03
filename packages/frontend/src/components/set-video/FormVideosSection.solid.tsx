/** @jsxImportSource @solidjs/web */
// "Your form videos" of one exercise, newest first, in its history and its details, in Solid
// (migration-plan.md, E1; was FormVideosSection in SetVideo.tsx): a tap plays one, Compare puts two
// dates side by side (the newest and the oldest to start with). Nothing while the exercise has none.
// Form videos are a module (Settings → Modules): off, the section is gone; the videos stay.
import { createMemo, createSignal, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { isOn } from '../../lib/modules.ts'
import { fmtDate } from '../../lib/format.ts'
import { defaultComparePair, formVideosFor, toggleCompare, type FormVideo } from '../../lib/set-videos.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../SetVideo.styles.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { CustomThumb } from '../CustomThumb.solid.tsx'
import { openCompare } from './CompareVideos.solid.tsx'
import { openSavedVideo } from './SavedVideo.solid.tsx'
import { itemLabel } from './set-video-core.ts'

function FormVideosList(props: { exId: string }) {
  const S = useStore.select((s) => s.S)
  const workouts = useStore.select((s) => s.S.workouts)
  const items = createMemo(() => formVideosFor({ workouts: workouts() }, props.exId))
  const [picking, setPicking] = createSignal(false)
  const [sel, setSel] = createSignal<string[]>([])
  const tap = (it: FormVideo) =>
    picking() ? setSel(toggleCompare(sel(), it.key, items())) : openSavedVideo(it, props.exId)
  return (
    <Show when={items().length}>
      <div {...sx('fv-section', styles.fvSection)}>
        <h4 class="sec">Your form videos</h4>
        <div class="fv-strip">
          <For each={items()} keyed={(it) => it.key}>
            {(it) => {
              const label = createMemo(() => itemLabel(it(), props.exId, S()))
              const on = () => picking() && sel().includes(it().key)
              return (
                <button
                  type="button"
                  data-swipe-ignore
                  class={['fv-tile', { 'pp-selected': on() }]}
                  aria-pressed={picking() ? (on() ? 'true' : 'false') : undefined}
                  aria-label={fmtDate(it().d, true, true) + ', ' + label()}
                  onClick={() => tap(it())}
                >
                  <span {...sx('fv-thumb', componentStyles.fvThumb)}>
                    <CustomThumb ex={{ custom: true, media: it().m }} />
                    <span class="wmedia-kind">
                      <Icon name="play" />
                    </span>
                  </span>
                  <span {...sx('fv-date', styles.fvDate)}>{fmtDate(it().d)}</span>
                  <span {...sx('fv-set', styles.fvSet)}>{label()}</span>
                </button>
              )
            }}
          </For>
        </div>
        <Show when={items().length >= 2}>
          <Show
            when={picking()}
            fallback={
              <Button
                size="sm"
                variant="tinted"
                icon="sides"
                style={{ 'margin-top': '8px' }}
                onClick={() => {
                  setPicking(true)
                  setSel(defaultComparePair(items()))
                }}
              >
                Compare two dates
              </Button>
            }
          >
            <div class="row fv-pick">
              <Button
                size="sm"
                variant="primary"
                icon="sides"
                disabled={sel().length !== 2}
                onClick={() =>
                  openCompare(
                    sel().map((k) => items().find((x) => x.key === k)),
                    props.exId,
                  )
                }
              >
                Compare
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPicking(false)}>
                Cancel
              </Button>
              <span class="small dim">Pick two dates</span>
            </div>
          </Show>
        </Show>
      </div>
    </Show>
  )
}

export default function FormVideosSection(props: { exId: string }) {
  const on = useStore.select((s) => isOn(s.S, 'videos'))
  return (
    <Show when={on()}>
      <FormVideosList exId={props.exId} />
    </Show>
  )
}
