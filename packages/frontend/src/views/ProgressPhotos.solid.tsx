/** @jsxImportSource @solidjs/web */
// The private progress-photo gallery, newest first. Photos are filed on a workout or under a day
// through the same helpers whether picked from files, taken in the camera, or moved in the viewer.
import { createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Button } from '../components/ui.solid.ts'
import Icon from '../components/Icon.solid.tsx'
import PhotoCamera from '../components/PhotoCamera.solid.tsx'
import { fileProgressPhoto, serverTakesDayPhotos } from '../lib/day-photos.ts'
import { fmtDate, todayISO } from '../lib/format.ts'
import { syncMedia } from '../lib/media-sync.ts'
import { nav } from '../lib/nav.ts'
import { COMPARE_MAX } from '../lib/photo-compare.ts'
import { photoDateOfFile } from '../lib/photo-date.ts'
import { monthGroups, photoCounts, photoNudge, type PhotoNudge } from '../lib/photo-gallery.ts'
import Heatmap from '../components/Heatmap.solid.tsx'
import { CheckinReminderRow } from '../components/CheckinReminderRow.solid.tsx'
import { CustomThumb } from '../shell/react-parts.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { sx } from '../solid/sx.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { componentStyles, styles } from './ProgressPhotos.styles.ts'
import { createProgressPhotoPicker } from './progress-photos/progress-photo-picker.solid.ts'
import AddPhotosSheet, { type PickedPhoto, type PhotoToSave } from './progress-photos/AddPhotosSheet.solid.tsx'
import PhotoView from './progress-photos/PhotoView.solid.tsx'
import { openProgressCompare } from './progress-photos/open-progress-compare.solid.tsx'
import { progressPhotosOf, type ProgressPhotoEntry } from './progress-photos/photo-gallery-model.ts'

const MAX_AT_ONCE = 20
const toast = (m: string) => useUI.getState().toast(m)
const photoCount = (n: number) => (n === 1 ? `${n} photo` : `${n} photos`)
const monthTitle = (month: string) => {
  const d = new Date(month + '-15T12:00:00')
  if (Number.isNaN(d.getTime())) return month
  try {
    return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(d)
  } catch {
    return month
  }
}

function nudgeLine(nudge: PhotoNudge) {
  if (nudge.kind === 'today') return "Today's photo is in. Looking good."
  if (nudge.kind !== 'ago') return 'Last photo: yesterday.'
  const unit = nudge.days === 1 ? 'day' : 'days'
  return `Last photo: ${nudge.days} ${unit} ago. Same spot, same light?`
}

export default function ProgressPhotos() {
  const S = useStore.select((s) => s.S)
  const workouts = useStore.select((s) => s.S.workouts)
  const dayPhotos = useStore.select((s) => s.S.dayPhotos)
  const photos = createMemo(() => progressPhotosOf({ workouts: workouts(), dayPhotos: dayPhotos() }))
  const months = createMemo(() => monthGroups(photos()))
  const counts = createMemo(() => photoCounts(photos()))
  const [comparing, setComparing] = createSignal(false)
  const [picked, setPicked] = createSignal<string[]>([])
  const [flashDay, setFlashDay] = createSignal<string>()
  const { pick, busy, canAdd, showAdd } = createProgressPhotoPicker()
  let fileInput: HTMLInputElement | undefined
  let list: HTMLDivElement | undefined
  let flashTimer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(flashTimer))
  const today = todayISO()
  const nudge = createMemo(() => photoNudge(photos(), today))

  const toggle = (key: string) =>
    setPicked((cur) => {
      if (cur.includes(key)) return cur.filter((k) => k !== key)
      if (cur.length >= COMPARE_MAX) {
        toast(`Up to ${COMPARE_MAX} photos at once.`)
        return cur
      }
      return [...cur, key]
    })
  const cancelCompare = () => {
    setComparing(false)
    setPicked([])
  }
  const runCompare = () => {
    const list = picked()
      .map((k) => photos().find((p) => p.key === k))
      .filter((p): p is ProgressPhotoEntry => !!p)
    if (list.length < 2) return
    cancelCompare()
    openProgressCompare(list)
  }

  const onFiles: JSX.EventHandler<HTMLInputElement, Event> = async (ev) => {
    const files = [...(ev.currentTarget.files || [])].slice(0, MAX_AT_ONCE)
    ev.currentTarget.value = ''
    if (!files.length) return
    const items: PickedPhoto[] = await Promise.all(
      files.map(async (file) => ({ file, ...(await photoDateOfFile(file, today)) })),
    )
    openSolidSheet((close) => <AddPhotosSheet items={items} close={close} save={save} />)
  }
  const save = async (items: PhotoToSave[]) => {
    const { user, config, update } = useStore.getState()
    const canDay = serverTakesDayPhotos(user, config)
    const n = { added: 0, noRoom: 0 }
    for (const it of items) {
      const got = await pick(it.file)
      if (!got) continue
      let res: ReturnType<typeof fileProgressPhoto> | undefined
      update((s) => {
        res = fileProgressPhoto(s, it.d, got, { canDay })
      })
      if (res === 'workout' || res === 'day') n.added++
      else if (res === 'no-room') n.noRoom++
    }
    if (n.added) {
      toast(`${photoCount(n.added)} added`)
      void syncMedia({ force: true })
    }
    if (n.noRoom)
      toast('Your server keeps photos only on days with a workout. An update lets it keep them for any day.')
  }
  const openCamera = () => {
    const overlays = photos()
    openSolidSheet(
      (close) => <PhotoCamera photos={overlays} close={close} onUse={(file) => save([{ file, d: todayISO() }])} />,
      { kind: 'viewer' },
    )
  }
  const jumpTo = (iso: string) => {
    const el = list?.querySelector(`[data-day="${iso}"]`)
    if (!el) return
    el.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    clearTimeout(flashTimer)
    setFlashDay(iso)
    flashTimer = setTimeout(() => setFlashDay(undefined), 900)
  }
  const photoClick = (p: ProgressPhotoEntry) => {
    if (comparing()) toggle(p.key)
    else openSolidSheet((close) => <PhotoView p={p} close={close} />, { kind: 'viewer' })
  }

  return (
    <>
      <div class="hdr">
        <button class="iconbtn" data-back="/stats" onClick={() => nav('/stats')} aria-label="Stats">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1>Progress photos</h1>
          <div class="sub">{photoCount(photos().length)}</div>
        </div>
        <Show when={photos().length >= 2}>
          <Show
            when={comparing()}
            fallback={
              <Button size="sm" variant="tinted" onClick={() => setComparing(true)}>
                Compare
              </Button>
            }
          >
            <Button size="sm" variant="ghost" onClick={cancelCompare}>
              Cancel
            </Button>
          </Show>
        </Show>
      </div>

      <Show when={!comparing()}>
        <Show when={showAdd()}>
          <div {...sx('pp-actions', componentStyles.ppActions)}>
            <Button variant="primary" icon="camera" disabled={!canAdd()} onClick={openCamera}>
              Take photo
            </Button>
            <Button variant="tinted" icon="image" disabled={!canAdd()} onClick={() => fileInput?.click()}>
              {busy() ? 'Loading…' : 'Add photos'}
            </Button>
            <input ref={(el) => (fileInput = el)} type="file" accept="image/*" multiple hidden onChange={onFiles} />
          </div>
        </Show>
        <Show when={nudge()}>
          {(line) => (
            <div class={['pp-nudge', line().kind === 'today' && 'done']}>
              <Icon name={line().kind === 'today' ? 'checkCircle' : 'camera'} />
              <span>{nudgeLine(line())}</span>
            </div>
          )}
        </Show>
        <div class="sect-b" style={{ 'margin-bottom': '14px' }}>
          <CheckinReminderRow />
        </div>
        <Show when={photos().length > 0}>
          <div class="card pp-activity">
            <h2>Photo days (last 12 months)</h2>
            <Heatmap S={S()} counts={counts()} onDay={jumpTo} legend={['Fewer', 'More']} countLabel={photoCount} />
          </div>
        </Show>
      </Show>
      <Show when={comparing()}>
        <div class="small dim" style={{ margin: '0 0 12px' }}>
          {picked().length < 2
            ? `Pick two or more photos, up to ${COMPARE_MAX}.`
            : `${photoCount(picked().length)} picked.`}
        </div>
      </Show>

      <Show
        when={photos().length}
        fallback={
          <div class="empty">
            <div class="ico">
              <Icon name="image" />
            </div>
            No progress photos yet. Take one now, or add one for any day before.
          </div>
        }
      >
        <div ref={(el) => (list = el)}>
          <For each={months()} keyed={(group) => group.month}>
            {(group) => (
              <section {...sx('pp-month', componentStyles.ppMonth)}>
                <h4 class="sec">{monthTitle(group().month)}</h4>
                <div {...sx('pp-grid', styles.ppGrid)}>
                  <For each={group().items} keyed={(photo) => photo.key}>
                    {(photo, index) => {
                      const at = createMemo(() => picked().indexOf(photo().key))
                      const day = createMemo(() => {
                        const d = photo().d
                        return group().items[index() - 1]?.d === d ? undefined : d
                      })
                      return (
                        <button
                          type="button"
                          data-swipe-ignore
                          data-day={day()}
                          class={[
                            'wmedia-item pp-tile',
                            { 'pp-selected': at() >= 0, 'pp-flash': !!day() && day() === flashDay() },
                          ]}
                          aria-label={fmtDate(photo().d, true, true)}
                          aria-pressed={comparing() ? (at() >= 0 ? 'true' : 'false') : undefined}
                          onClick={() => photoClick(photo())}
                        >
                          <ReactIsland component={CustomThumb} props={{ ex: { custom: true, media: photo().m } }} />
                          <span class="pp-pill pp-tile-date">{fmtDate(photo().d)}</span>
                          <Show when={at() >= 0}>
                            <span {...sx('pp-check', styles.ppCheck)}>{at() + 1}</span>
                          </Show>
                        </button>
                      )
                    }}
                  </For>
                </div>
              </section>
            )}
          </For>
        </div>
      </Show>

      <Show when={comparing() && picked().length >= 2}>
        <div {...sx('pp-cta', styles.ppCta)}>
          <Button variant="primary" onClick={runCompare}>
            {`Compare ${photoCount(picked().length)}`}
          </Button>
        </div>
      </Show>
    </>
  )
}
