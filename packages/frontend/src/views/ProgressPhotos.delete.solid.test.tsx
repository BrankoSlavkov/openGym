/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore, DEF } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import PhotoView from './progress-photos/PhotoView.solid.tsx'
import AddPhotosSheet, { type AddPhotosSheetProps } from './progress-photos/AddPhotosSheet.solid.tsx'
import { progressPhotosOf } from './progress-photos/photo-gallery-model.ts'
import { pickDate } from '../components/DateField.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

/* #558: a progress photo can be removed from the gallery's full-size view. It comes off the workout
   it belongs to and nothing else (the same photo on another workout stays), and Undo puts it back
   where it was. */
const ref = (n: number, extra = {}): import('../lib/domain-types.ts').MediaRef => ({
  kind: 'image',
  hash: String(n).padStart(64, '0'),
  mime: 'image/jpeg',
  size: 10,
  width: 4,
  height: 3,
  at: 1,
  ...extra,
})
const state = () => ({
  ...structuredClone(DEF),
  workouts: [
    { id: 'w1', d: '2026-10-01', start: 1, entries: [], media: [ref(1), ref(2), ref(3)] },
    { id: 'w2', d: '2026-10-05', start: 2, entries: [], media: [ref(2)] },
  ],
})

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  localStorage.clear()
  useStore.setState({ S: state(), user: null, ready: true })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  useUI.getState().closeAll?.()
})

const button = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent === label,
  )
const media = (id: string | null | undefined) =>
  requiredTestValue(useStore.getState().S.workouts.find((w) => w.id === id)).media

describe('removing a progress photo', () => {
  it('asks first, takes it off that workout only, and Undo puts it back in its place', () => {
    const p = progressPhotosOf(useStore.getState().S).find(
      (x) => requiredTestValue(x.w).id === 'w1' && x.m.hash === ref(2).hash,
    )
    let closed = 0
    interact(() =>
      root.render(() => (
        <PhotoView
          p={requiredTestValue(p)}
          close={() => {
            closed++
          }}
        />
      )),
    )
    interact(() => requiredTestValue(button('Remove')).click()) // the trash in the bar
    expect(host.textContent).toContain('Remove this photo or video?')
    interact(() =>
      requiredTestValue(
        [...host.querySelectorAll<HTMLButtonElement>('.mviewer-ask button')].find((b) => b.textContent === 'Remove'),
      ).click(),
    )
    expect(closed).toBe(1)
    expect(requiredTestValue(media('w1')).map((m) => m.hash)).toEqual([ref(1).hash, ref(3).hash])
    expect(requiredTestValue(media('w2')).map((m) => m.hash)).toEqual([ref(2).hash])
    const ui = useUI.getState()
    expect(ui.toastMsg).toBe('Photo removed')
    expect(ui.toastAction?.label).toBe('Undo')
    interact(() => ui.runToastAction())
    expect(media('w1')).toEqual([ref(1), ref(2), ref(3)])
  })

  it('Cancel leaves it as it was', () => {
    const before = structuredClone(useStore.getState().S.workouts)
    const p = progressPhotosOf(useStore.getState().S)[0]
    interact(() => root.render(() => <PhotoView p={requiredTestValue(p)} close={() => {}} />))
    interact(() => requiredTestValue(button('Remove')).click())
    interact(() => requiredTestValue(button('Cancel')).click())
    expect(useStore.getState().S.workouts).toEqual(before)
  })
})

describe('photos filed under a day (#557)', () => {
  it('show in the gallery with the workout photos, and come off with Undo the same way', () => {
    useStore.setState({
      S: legacyProfileFixture({ ...state(), dayPhotos: { [ref(7).hash]: { d: '2026-10-03', m: ref(7), _ts: 1 } } }),
    })
    const photos = progressPhotosOf(useStore.getState().S)
    expect(photos.map((p) => p.d)).toEqual(['2026-10-05', '2026-10-03', '2026-10-01', '2026-10-01', '2026-10-01'])
    const p = photos.find((x) => x.day)
    interact(() => root.render(() => <PhotoView p={requiredTestValue(p)} close={() => {}} />))
    interact(() => requiredTestValue(button('Remove')).click())
    interact(() =>
      requiredTestValue(
        [...host.querySelectorAll<HTMLButtonElement>('.mviewer-ask button')].find((b) => b.textContent === 'Remove'),
      ).click(),
    )
    expect(requiredTestValue(useStore.getState().S.dayPhotos)[ref(7).hash]).toEqual({ _ts: expect.any(Number) })
    interact(() => useUI.getState().runToastAction())
    expect(requiredTestValue(useStore.getState().S.dayPhotos)[ref(7).hash]).toMatchObject({
      d: '2026-10-03',
      m: ref(7),
    })
    expect(useStore.getState().S.workouts.map((w) => requiredTestValue(w.media).length)).toEqual([3, 1])
  })
})

describe('adding photos, each with its own day (#940)', () => {
  const item = (d: string | null, source: 'photo' | 'file' | null = d ? 'photo' : null) => ({
    file: new File(['x'], 'photo.jpg', { type: 'image/jpeg' }),
    d,
    source,
  })
  it('one photo: the day it was taken, changeable, never a day to come', async () => {
    const save = vi.fn<AddPhotosSheetProps['save']>(async () => {})
    interact(() => root.render(() => <AddPhotosSheet items={[item('2026-09-14')]} close={() => {}} save={save} />))
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Add 1 photo')
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('[data-datefield]')).value).toBe('2026-09-14')
    expect(host.textContent).toContain('Date from the photo itself.')
    expect(host.querySelector<HTMLElement>('.pp-step')).toBeNull()
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    expect(
      pickDate(
        host.querySelector<HTMLButtonElement>('[data-datefield]'),
        tomorrow.getFullYear() +
          '-' +
          String(tomorrow.getMonth() + 1).padStart(2, '0') +
          '-' +
          String(tomorrow.getDate()).padStart(2, '0'),
      ),
    ).toBe(false)
    await interactAsync(async () => {
      requiredTestValue(button('Add')).click()
    })
    expect(save).toHaveBeenCalledWith([expect.objectContaining({ d: '2026-09-14' })])
  })
  it('several: one at a time, each its own day, and a photo without a day is shown instead of saving', async () => {
    const save = vi.fn<AddPhotosSheetProps['save']>(async () => {})
    interact(() =>
      root.render(() => (
        <AddPhotosSheet
          items={[item('2026-09-14'), item(null), item('2026-08-01', 'file')]}
          close={() => {}}
          save={save}
        />
      )),
    )
    expect(host.textContent).toContain('1 of 3')
    interact(() => requiredTestValue(button('Next')).click())
    expect(host.textContent).toContain('2 of 3')
    expect(host.textContent).toContain('No date found. Which day was it?')
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('[data-datefield]')).value).toBe('') // "Pick a day", not a silent today
    interact(() => requiredTestValue(button('Next')).click())
    expect(host.textContent).toContain('A guess from the file date. Worth a look.')
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('[data-datefield]')).value).toBe('2026-08-01')
    await interactAsync(async () => {
      requiredTestValue(button('Add')).click()
    })
    expect(save).not.toHaveBeenCalled()
    expect(host.textContent).toContain('2 of 3') // jumped to the one without a day
    expect(pickDate(host.querySelector<HTMLButtonElement>('[data-datefield]'), '2026-09-01')).toBe(true)
    expect(host.textContent).toContain('Your pick.')
    await interactAsync(async () => {
      requiredTestValue(button('Add')).click()
    })
    expect(requiredTestValue(save.mock.calls[0][0]).map((x) => x.d)).toEqual(['2026-09-14', '2026-09-01', '2026-08-01'])
  })
})

describe('changing the day of a photo (#940)', () => {
  it('moves a workout photo to a quiet day, under that day', () => {
    const p = progressPhotosOf(useStore.getState().S).find((x) => x.w?.id === 'w2')
    let closed = 0
    interact(() =>
      root.render(() => (
        <PhotoView
          p={requiredTestValue(p)}
          close={() => {
            closed++
          }}
        />
      )),
    )
    expect(pickDate(button('Change the day'), '2026-09-20')).toBe(true)
    expect(closed).toBe(1)
    expect(media('w2') || []).toEqual([])
    expect(requiredTestValue(useStore.getState().S.dayPhotos)[ref(2).hash]).toMatchObject({
      d: '2026-09-20',
      m: ref(2),
    })
    expect(useUI.getState().toastMsg).toMatch(/^Moved to /)
  })
})
