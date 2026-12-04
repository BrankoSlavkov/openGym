/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { Button } from '../../components/ui.solid.ts'
import DateField from '../../components/DateField.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { todayISO } from '../../lib/format.ts'
import type { PhotoDate } from '../../lib/photo-date.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../ProgressPhotos.styles.ts'

const ISO = /^\d{4}-\d{2}-\d{2}$/

function Preview(props: { file?: Blob }) {
  const [url, setUrl] = createSignal<string | null>(null)
  createEffect(
    () => props.file,
    (file) => {
      setUrl(null)
      if (!file || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return
      let next: string
      try {
        next = URL.createObjectURL(file)
      } catch {
        return
      }
      setUrl(next)
      return () => URL.revokeObjectURL(next)
    },
  )
  return (
    <div {...sx('pp-preview', componentStyles.ppPreview)}>
      <Show when={url()} fallback={<Icon name="image" />}>
        {(src) => <img src={src()} alt="" />}
      </Show>
    </div>
  )
}

const sourceLine = (it: PhotoDate) =>
  it.source === 'photo'
    ? 'Date from the photo itself.'
    : it.source === 'name'
      ? 'Date from the file name.'
      : it.source === 'file'
        ? 'A guess from the file date. Worth a look.'
        : 'No date found. Which day was it?'

export type PickedPhoto = PhotoDate & { file: File }
export interface PhotoToSave {
  file: Blob
  d: string
}

export interface AddPhotosSheetProps {
  items: PickedPhoto[]
  close: () => void
  save: (items: PhotoToSave[]) => Promise<void>
}

/** Review the suggested day for each picked photo before filing it. */
export default function AddPhotosSheet(props: AddPhotosSheetProps) {
  const today = todayISO()
  const [dates, setDates] = createSignal(untrack(() => props.items.map((i) => i.d || '')))
  const [at, setAt] = createSignal(0)
  const [busy, setBusy] = createSignal(false)
  const n = createMemo(() => props.items.length)
  const okDay = (d: string | undefined) => !!d && ISO.test(d) && d <= today
  const item = createMemo(() => props.items[at()])
  const date = createMemo(() => dates()[at()])
  const setDate = (index: number, d: string) => setDates((cur) => cur.map((x, i) => (i === index ? d : x)))
  const go = async () => {
    if (busy()) return
    const missing = dates().findIndex((d) => !okDay(d))
    if (missing >= 0) {
      setAt(missing)
      return
    }
    setBusy(true)
    try {
      await props.save(props.items.map((x, i) => ({ ...x, d: dates()[i] ?? '' })))
    } finally {
      setBusy(false)
      props.close()
    }
  }
  return (
    <Show when={item()}>
      {(it) => (
        <>
          <h3>{n() === 1 ? `Add ${n()} photo` : `Add ${n()} photos`}</h3>
          <Preview file={it().file} />
          <Show when={n() > 1}>
            <div {...sx('pp-step', styles.ppStep)} dir="ltr">
              <button
                type="button"
                class="iconbtn"
                aria-label="Previous"
                disabled={at() === 0}
                onClick={() => setAt((a) => a - 1)}
              >
                <Icon name="chevronLeft" />
              </button>
              <span class="small" aria-live="polite">{`${at() + 1} of ${n()}`}</span>
              <button
                type="button"
                class="iconbtn"
                aria-label="Next"
                disabled={at() === n() - 1}
                onClick={() => setAt((a) => a + 1)}
              >
                <Icon name="chevronRight" />
              </button>
            </div>
          </Show>
          <label class="measure-date" style={{ display: 'block', margin: '12px 0 4px' }}>
            <span class="small">Date</span>
            <For each={[at()]}>
              {(index) => (
                <DateField value={dates()[index]} max={today} onChange={(d) => setDate(index, d)} label="Date" />
              )}
            </For>
          </label>
          <div
            class={['small', okDay(date()) && it().source !== 'file' ? 'muted' : 'pp-warn']}
            style={{ 'margin-bottom': '14px' }}
          >
            {date() && date() !== (it().d || '') ? 'Your pick.' : sourceLine(it())}
          </div>
          <Button variant="primary" disabled={busy()} onClick={go}>
            {busy() ? 'Loading…' : 'Add'}
          </Button>
          <div style={{ height: '8px' }} />
          <Button variant="ghost" class="dim" disabled={busy()} onClick={() => props.close()}>
            Cancel
          </Button>
        </>
      )}
    </Show>
  )
}
