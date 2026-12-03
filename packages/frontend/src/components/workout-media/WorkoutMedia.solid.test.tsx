/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A logged workout's photos and videos in its detail sheet and the history row: a picked file
// goes through the same ingest as an exercise's picture (mocked here — lib/media-ingest.ts has its
// own tests), lands in the local store as pending and on the saved record, stamped; the grid shows
// posters and opens the full-screen viewer, where one can be removed; a seventh is refused. In Solid
// (migration-plan.md, E1; moved from sheets.workout-media.test.tsx, which keeps the history row's case).
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from '../sheets/solid-sheets-lazy.ts'

const h = vi.hoisted(() => ({ ingest: vi.fn<typeof import('../../lib/media-ingest.ts').ingestMediaFile>() }))
vi.mock('../../lib/media-ingest.ts', () => ({
  ingestMediaFile: (...a: Parameters<NonNullable<typeof h.ingest>>) => requiredTestValue(h.ingest)(...a),
}))

import { DEF, useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { createMediaStore, memoryBackend, _setMediaStore } from '../../lib/media-store.ts'
import { workoutDetailSheet } from '../sheets/solid-sheets-lazy.ts'
import WorkoutMediaSection from './WorkoutMediaSection.solid.tsx'
import { openWorkoutMediaViewer } from './WorkoutMediaViewer.solid.tsx'
import { WORKOUT_MEDIA_MAX } from '../../lib/media-refs.ts'
import { workoutOption } from '../../lib/workout-options.test-util.ts'
import { sheetNode } from '../sheets/top-sheet.test-util.ts'
import { requiredTestValue } from '../../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const hex = (n: number) => n.toString(16).padStart(2, '0').repeat(32)
const refOf = (n: number, kind = 'image'): import('../../lib/domain-types.ts').MediaRef =>
  kind === 'video'
    ? {
        kind: 'video',
        hash: hex(n),
        mime: 'video/mp4',
        size: 400000,
        width: 1280,
        height: 720,
        dur: 6,
        codec: 'avc1',
        poster: { hash: hex(n + 100), mime: 'image/webp', size: 2000, width: 480, height: 270 },
        at: 1727000000000,
      }
    : {
        kind: 'image',
        hash: hex(n),
        mime: 'image/webp',
        size: 200000,
        width: 1600,
        height: 1200,
        poster: { hash: hex(n + 100), mime: 'image/webp', size: 2000, width: 480, height: 360 },
        at: 1727000000000,
      }

function render(el: import('../../test-mount.ts').Renderable) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}
function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  return Object.assign(render(sheetNode(requiredTestValue(sheet))), { sheet })
}
const settle = async () => {
  for (let i = 0; i < 6; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}
async function pick(host: HTMLDivElement & { sheet: SheetEntry | undefined }, count = 1, ingested = count) {
  const input = host.querySelector<HTMLInputElement>('.wmedia input[type="file"]')
  const files = Array.from({ length: count }, (_, i) => new File(['x' + i], `IMG_00${i}.HEIC`, { type: 'image/heic' }))
  Object.defineProperty(input, 'files', { value: files, configurable: true })
  const before = requiredTestValue(h.ingest).mock.calls.length
  interact(() => {
    requiredTestValue(input).dispatchEvent(new Event('change', { bubbles: true }))
  })
  const end = Date.now() + 4000
  while (
    requiredTestValue(h.ingest).mock.calls.length < before + ingested ||
    (host.textContent.includes('Loading…') && Date.now() < end)
  ) {
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 10))
    })
  }
  await settle()
}
const workout = (
  extra: Partial<import('../../lib/domain-types.ts').Workout> = {},
): import('../../lib/domain-types.ts').Workout => ({
  id: 'w1',
  d: '2026-09-15',
  start: Date.UTC(2026, 8, 15, 17),
  end: Date.UTC(2026, 8, 15, 18),
  name: 'Push',
  vol: 0,
  prs: [],
  routineIds: [],
  entries: [],
  _ts: 5,
  ...extra,
})

let media: ReturnType<typeof createMediaStore>, next: number

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSolidSheets())
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: { ...structuredClone(DEF), workouts: [workout()] }, user: null, config: null })
  document.body.innerHTML = ''
  media = createMediaStore(
    { ...memoryBackend(), persistent: true, name: 'test' },
    { objectURL: { createObjectURL: () => 'blob:t/1', revokeObjectURL(this: void) {} } },
  )
  _setMediaStore(media)
  next = 1
  h.ingest = vi.fn(async () => {
    const n = next++
    const kind = n % 2 ? 'image' : 'video'
    const r = refOf(n, kind)
    return {
      media: r,
      blobs: [
        { hash: requiredTestValue(r.hash), blob: new Blob(['main' + n]), mime: r.mime },
        {
          hash: requiredTestValue(requiredTestValue(r.poster).hash),
          blob: new Blob(['poster' + n]),
          mime: 'image/webp',
        },
      ],
      warnings: [],
    }
  })
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
  _setMediaStore(null)
})

describe("a workout's photos and videos", () => {
  it('asks for images and videos, several at once', () => {
    workoutDetailSheet(S().workouts[0])
    const input = renderTop().querySelector<HTMLInputElement>('.wmedia input[type="file"]')
    expect(requiredTestValue(input).getAttribute('accept')).toBe('image/*,video/*')
    expect(requiredTestValue(input).multiple).toBe(true)
  })

  it('a picked photo and video land on the saved record, stamped, with their files pending — never the file name', async () => {
    workoutDetailSheet(S().workouts[0])
    const host = renderTop()
    await pick(host, 2)
    const w = S().workouts[0]
    expect(w.media).toEqual([refOf(1), refOf(2, 'video')])
    expect(w._ts).toBeGreaterThan(5)
    expect(
      [...media.pendingNow()].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
    ).toEqual(
      [hex(1), hex(101), hex(2), hex(102)].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
    )
    expect(host.querySelectorAll<HTMLElement>('.wmedia-item')).toHaveLength(2)
    expect(host.querySelectorAll<HTMLElement>('.wmedia-kind')).toHaveLength(1) // the play badge on the video
    expect(JSON.stringify(S())).not.toContain('IMG_00')
  })

  it('shows posters in the grid, and opens the viewer on the one tapped', async () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout({ media: [refOf(1), refOf(2, 'video')] })] } }))
    await media.put(hex(101), new Blob(['p']), { mime: 'image/webp' })
    workoutDetailSheet(S().workouts[0])
    const host = renderTop()
    await settle()
    expect(host.querySelector<HTMLImageElement>('.wmedia-item img.thumb')?.getAttribute('src')).toBe('blob:t/1')
    interact(() => host.querySelectorAll<HTMLElement>('.wmedia-item')[1].click())
    const top = useUI.getState().sheets.at(-1)
    expect(requiredTestValue(top).kind).toBe('viewer')
    const viewer = renderTop()
    expect(requiredTestValue(viewer.querySelector<HTMLElement>('.mviewer-count')).textContent).toBe('2 / 2')
    expect(viewer.querySelector<HTMLElement>('.exmedia.viewer')).toBeTruthy()
    interact(() =>
      requiredTestValue(viewer.querySelector<HTMLButtonElement>('button[aria-label="Previous"]')).click(),
    )
    expect(requiredTestValue(viewer.querySelector<HTMLElement>('.mviewer-count')).textContent).toBe('1 / 2')
  })

  it('Remove in the viewer asks, then takes it off the record and stamps it', async () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout({ media: [refOf(1), refOf(3)] })] } }))
    workoutDetailSheet(S().workouts[0])
    const detail = renderTop()
    interact(() => detail.querySelectorAll<HTMLElement>('.wmedia-item')[0].click())
    const viewer = renderTop()
    interact(() =>
      requiredTestValue(viewer.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')).click(),
    )
    expect(viewer.textContent).toContain('Remove this photo or video?')
    expect(S().workouts[0].media).toHaveLength(2)
    interact(() =>
      requiredTestValue(
        [...viewer.querySelectorAll<HTMLButtonElement>('.mviewer-ask button')].find(
          (b) => b.textContent.trim() === 'Remove',
        ),
      ).click(),
    )
    expect(requiredTestValue(S().workouts[0].media).map((m) => m.hash)).toEqual([hex(3)])
    expect(S().workouts[0]._ts).toBeGreaterThan(5)
    expect(requiredTestValue(viewer.querySelector<HTMLElement>('.mviewer-count')).textContent).toBe('1 / 1')
  })

  it('a full workout offers no Add and says how many fit; a seventh picked in a batch is refused', async () => {
    workoutDetailSheet(S().workouts[0])
    const host = renderTop()
    await pick(host, WORKOUT_MEDIA_MAX + 1, WORKOUT_MEDIA_MAX)
    expect(S().workouts[0].media).toHaveLength(WORKOUT_MEDIA_MAX)
    expect(h.ingest).toHaveBeenCalledTimes(WORKOUT_MEDIA_MAX) // the seventh is never ingested
    expect(useUI.getState().toastMsg).toBe(`Up to ${WORKOUT_MEDIA_MAX} photos or videos per workout.`)
    expect(host.querySelector<HTMLElement>('.wmedia-add')).toBeNull()
    expect(host.textContent).toContain(`Up to ${WORKOUT_MEDIA_MAX} photos or videos per workout.`)
  })

  it('a batch bigger than the room left ingests only what fits', async () => {
    useStore.setState((s) => ({
      S: { ...s.S, workouts: [workout({ media: [1, 3, 5, 7].map((n) => refOf(n + 20)) })] },
    }))
    workoutDetailSheet(S().workouts[0])
    const host = renderTop()
    await pick(host, 5, 2)
    expect(h.ingest).toHaveBeenCalledTimes(2)
    expect(S().workouts[0].media).toHaveLength(WORKOUT_MEDIA_MAX)
    expect(useUI.getState().toastMsg).toBe(`Up to ${WORKOUT_MEDIA_MAX} photos or videos per workout.`)
    expect([...media.pendingNow()]).toHaveLength(4) // two files, each with its poster
  })

  it('a server without media storage: no section while there is nothing; with some, no Add and why', async () => {
    useStore.setState({ user: { id: 'u1', name: 'One' }, config: {} })
    workoutDetailSheet(S().workouts[0])
    expect(renderTop().querySelector<HTMLElement>('.wmedia')).toBeNull()
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout({ media: [refOf(1)] })] } }))
    workoutDetailSheet(S().workouts[0])
    const host = renderTop()
    expect(host.querySelectorAll<HTMLElement>('.wmedia-item')).toHaveLength(1)
    expect(host.querySelector<HTMLElement>('.wmedia-add')).toBeNull()
    expect(host.textContent).toContain('Your server does not store photos and videos yet.')
    // Let the media store's async answers land inside act, not after the test.
    await settle()
  })

  it('signed in, Add is offered only when the server says a workout may carry media', async () => {
    const caps = { imageMB: 2, gifMB: 8, videoMB: 40, videoSec: 60, quotaMB: 200 }
    useStore.setState({ user: { id: 'u1', name: 'One' }, config: { media: caps } })
    expect(
      render(() => <WorkoutMediaSection w={S().workouts[0]} hint />).querySelector<HTMLElement>('.wmedia'),
    ).toBeNull()
    useStore.setState({ config: { media: { ...caps, workouts: true } } })
    expect(
      render(() => <WorkoutMediaSection w={S().workouts[0]} hint />).querySelector<HTMLElement>('.wmedia-add'),
    ).toBeTruthy()
    // Config not known yet (offline start): offered, the files wait here.
    useStore.setState({ config: null })
    expect(
      render(() => <WorkoutMediaSection w={S().workouts[0]} />).querySelector<HTMLElement>('.wmedia-add'),
    ).toBeTruthy()
    // A guest is not held to it: the files stay on the device.
    useStore.setState({ user: null, config: { media: caps } })
    expect(
      render(() => <WorkoutMediaSection w={S().workouts[0]} />).querySelector<HTMLElement>('.wmedia-add'),
    ).toBeTruthy()
    // Let the media store's async answers land inside act, not after the test.
    await settle()
  })

  it('a browser that cannot store files shows no empty section', async () => {
    media = createMediaStore(
      { ...memoryBackend(), persistent: false, name: 'mem' },
      { objectURL: { createObjectURL: () => 'blob:t/1', revokeObjectURL(this: void) {} } },
    )
    _setMediaStore(media)
    const host = render(() => <WorkoutMediaSection w={S().workouts[0]} hint />)
    await settle()
    expect(host.querySelector<HTMLElement>('.wmedia')).toBeNull()
  })

  it("signed out, the finish screen's section explains itself; where the files live is said once there are some", async () => {
    const host = render(() => <WorkoutMediaSection w={S().workouts[0]} hint />)
    expect(host.textContent).toContain('A progress photo or a form-check video, kept with this workout.')
    expect(host.textContent).not.toContain('Kept on this device only')
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout({ media: [refOf(1)] })] } }))
    const withOne = render(() => <WorkoutMediaSection w={S().workouts[0]} hint />)
    expect(withOne.textContent).toContain('Kept on this device only')
    // Let the media store's async answers land inside act, not after the test.
    await settle()
  })

  it('the viewer takes focus, keeps Tab inside, and steps with the arrow keys (mirrored right to left)', async () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout({ media: [refOf(1), refOf(3), refOf(5)] })] } }))
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    openWorkoutMediaViewer(S().workouts[0], 0)
    const host = renderTop()
    const box = host.querySelector<HTMLElement>('.mviewer')
    const count = () => requiredTestValue(host.querySelector<HTMLElement>('.mviewer-count')).textContent
    expect(document.activeElement).toBe(host.querySelector<HTMLButtonElement>('button[aria-label="Close"]'))
    const key = (k: string, extra = {}) =>
      interact(() => {
        requiredTestValue(document.activeElement).dispatchEvent(
          new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }),
        )
      })
    key('ArrowRight')
    expect(count()).toBe('2 / 3')
    key('ArrowLeft')
    key('ArrowLeft')
    expect(count()).toBe('3 / 3')
    // Tab from the last control wraps to the first; Shift+Tab from the first to the last.
    const buttons = [...requiredTestValue(box).querySelectorAll('button')]
    requiredTestValue(buttons.at(-1)).focus()
    key('Tab')
    expect(document.activeElement).toBe(buttons[0])
    key('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(buttons.at(-1))
    document.documentElement.dir = 'rtl'
    try {
      key('ArrowRight')
      expect(count()).toBe('2 / 3')
    } finally {
      document.documentElement.dir = 'ltr'
    }
    // Let the media store's async answers land inside act, not after the test.
    await settle()
  })

  it('Delete workout in the detail sheet says its photos and videos go with it', async () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [workout({ media: [refOf(1)] })] } }))
    workoutDetailSheet(S().workouts[0])
    const host = renderTop()
    const option = workoutOption(host, 'Delete workout')
    interact(() => requiredTestValue(option).click())
    expect(renderTop().textContent).toContain(
      'This removes it from your history for good. Its photo or video is deleted with it.',
    )
    // Let the media store's async answers land inside act, not after the test.
    await settle()
  })

  it('Delete workout without any says nothing about them', () => {
    workoutDetailSheet(S().workouts[0])
    const host = renderTop()
    const option = workoutOption(host, 'Delete workout')
    interact(() => requiredTestValue(option).click())
    expect(renderTop().textContent).not.toContain('deleted with it')
  })

  it("a set's form video sits after the workout's own and opens in its own sheet", async () => {
    const setVideo = refOf(4, 'video')
    useStore.setState((s) => ({
      S: {
        ...s.S,
        workouts: [
          workout({
            media: [refOf(1)],
            entries: [
              { id: '0043', target: { sets: 1, reps: 5 }, sets: [{ w: 100, r: 5, done: true, media: [setVideo] }] },
            ],
          }),
        ],
      },
    }))
    const host = render(() => <WorkoutMediaSection w={S().workouts[0]} />)
    const items = [...host.querySelectorAll<HTMLElement>('.wmedia-item')]
    expect(items).toHaveLength(2)
    expect(items[1].getAttribute('aria-label')).toMatch(/^Form video: /)
    interact(() => items[1].click())
    const sheet = renderTop()
    expect(sheet.querySelector('.fv-player')).toBeTruthy()
    await settle()
  })
})
