/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A set's own form video in Solid (migration-plan.md, E1; the same cases as SetVideo.test.tsx): the
// sheet that films it (the camera or the phone's videos, the caps of the server in force, where it
// is kept, said once that it stays private) and the player. The ingest is mocked; the rest is the
// real store.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const h = vi.hoisted(() => ({ ingest: vi.fn<typeof import('../../lib/media-ingest.ts').ingestMediaFile>() }))
vi.mock('../../lib/media-ingest.ts', () => ({
  ingestMediaFile: (...a: Parameters<typeof import('../../lib/media-ingest.ts').ingestMediaFile>) => h.ingest(...a),
}))

import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { _setMediaStore, type createMediaStore } from '../../lib/media-store.ts'
import { requiredTestValue } from '../../test-required.ts'
import { $ } from '../../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import { mountTopSheet, unmountAll } from '../sheets/top-sheet.test-util.ts'
import { filmSetSheet } from './FilmSetSheet.solid.tsx'
import FormVideoPlayer from './FormVideoPlayer.solid.tsx'
import { CAPS, choose, hex, mediaError, memoryMedia, settle, video } from './set-video.test-util.ts'

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const sets = (i: number) => requiredTestValue(requiredTestValue(S().active).entries[0].sets)[i]
const active = () => ({
  id: 'live',
  d: '2026-10-28',
  start: 1,
  name: 'Legs',
  entries: [
    {
      id: '0043',
      target: { sets: 2, reps: 5 },
      sets: [
        { w: 100, r: 5, done: true },
        { w: 100, r: 5, done: false },
      ],
    },
  ],
})
function draw(view: () => import('@solidjs/web').JSX.Element) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}

let media: ReturnType<typeof createMediaStore>
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: { ...structuredClone(DEF), active: active(), workouts: [] }, user: null, config: null })
  document.body.innerHTML = ''
  media = memoryMedia()
  h.ingest = vi.fn(async () => {
    const r = video(1)
    return {
      media: r,
      blobs: [
        { hash: requiredTestValue(r.hash), blob: new Blob(['main']), mime: r.mime },
        { hash: requiredTestValue(requiredTestValue(r.poster).hash), blob: new Blob(['poster']), mime: 'image/webp' },
      ],
      warnings: [],
    }
  })
})
afterEach(() => {
  unmountAll(mounted)
  _setMediaStore(null)
})

describe('filming a set', () => {
  it('records with the back camera or picks a video, and puts it on that set', async () => {
    filmSetSheet({ entry: 0, set: 1 }, 'Film Set 2')
    const host = mountTopSheet(mounted)
    expect($(host, 'h3').textContent).toBe('Film Set 2')
    const cam = $<HTMLInputElement>(host, 'input[type="file"][capture]')
    expect(cam.getAttribute('capture')).toBe('environment')
    expect(cam.getAttribute('accept')).toBe('video/*')
    expect($<HTMLInputElement>(host, 'input[type="file"]:not([capture])').getAttribute('accept')).toBe('video/*')
    expect(host.textContent).toContain(
      'Only for you. Your videos never go to the Coach, MCP, share cards, Wrapped or PDFs.',
    )
    await choose(host)
    expect(requiredTestValue(sets(1).media).map((m) => m.hash)).toEqual([hex(1)])
    expect('local' in requiredTestValue(sets(1).media)[0]).toBe(false)
    expect(await media.has(hex(1))).toBe(true)
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toBe('Video saved with this set')
  })

  it("holds the video to the server's caps, and says why one is refused", async () => {
    useStore.setState({ user: { id: 'u1' }, config: { media: { ...CAPS, sets: true } } })
    filmSetSheet({ entry: 0, set: 0 }, 'Film Set 1')
    const host = mountTopSheet(mounted)
    expect(host.textContent).toContain('Up to 30 seconds.')
    h.ingest = vi.fn(async () => {
      throw mediaError('too-long', { sec: 30 })
    })
    await choose(host, 'library')
    expect(h.ingest.mock.calls[0][1]).toMatchObject({ videoMB: 25, videoSec: 30 })
    expect(useUI.getState().toastMsg).toBe('That video is too long. Max 30 seconds.')
    expect('media' in sets(0)).toBe(false)
    h.ingest = vi.fn(async () => {
      throw mediaError('too-large', { mb: 25 })
    })
    await choose(host, 'library')
    expect(useUI.getState().toastMsg).toBe('That file is too big. Max 25 MB.')
  })

  it('refuses a photo: a set gets a video', async () => {
    h.ingest = vi.fn(async () => ({
      media: { kind: 'image', hash: hex(3), mime: 'image/webp', size: 10, width: 2, height: 2, at: 1 },
      blobs: [],
      warnings: [],
    }))
    filmSetSheet({ entry: 0, set: 0 }, 'Film Set 1')
    const host = mountTopSheet(mounted)
    await choose(host)
    expect('media' in sets(0)).toBe(false)
    expect(useUI.getState().toastMsg).toBe('That’s a photo. Pick a video for a set.')
  })

  it('signed in: "Keep videos on this phone only" marks it, and a server that keeps none does by itself', async () => {
    useStore.setState({ user: { id: 'u1' }, config: { media: { ...CAPS, sets: true } } })
    filmSetSheet({ entry: 0, set: 0 }, 'Film Set 1')
    let host = mountTopSheet(mounted)
    const sw = $<HTMLButtonElement>(host, 'button[role="switch"]')
    expect(sw.getAttribute('aria-checked')).toBe('false')
    interact(() => sw.click())
    expect(S().formVideoLocal).toBe(true)
    expect(sw.getAttribute('aria-checked')).toBe('true')
    await choose(host)
    expect(requiredTestValue(sets(0).media)[0].local).toBe(true)

    // A server from before v1.4.4 (no media.sets): no switch, a note, and kept here.
    useStore.setState({ S: { ...S(), formVideoLocal: undefined, active: active() }, config: { media: CAPS } })
    filmSetSheet({ entry: 0, set: 1 }, 'Film Set 2')
    host = mountTopSheet(mounted)
    expect(host.querySelector('button[role="switch"]')).toBeNull()
    expect(host.textContent).toContain('Your server doesn’t keep set videos, so this one stays on this phone.')
    await choose(host)
    expect(requiredTestValue(sets(1).media)[0].local).toBe(true)
  })
})

describe('playing one', () => {
  it('loops muted inline with controls, and switches to half speed', async () => {
    await media.put(hex(1), new Blob(['main']), { mime: 'video/mp4', pending: true })
    const host = draw(() => <FormVideoPlayer m={video(1)} label="Set 1" />)
    await settle()
    await vi.waitFor(() => expect(host.querySelector('video')).not.toBeNull())
    const v = $<HTMLVideoElement>(host, 'video')
    expect(v.muted).toBe(true)
    expect(v.hasAttribute('muted')).toBe(true)
    expect(v.loop).toBe(true)
    expect(v.controls).toBe(true)
    expect(v.hasAttribute('playsinline')).toBe(true)
    expect(v.getAttribute('aria-label')).toBe('Set 1')
    const half = [...host.querySelectorAll<HTMLButtonElement>('.fv-speed button')].find((b) => b.textContent === '0.5×')
    interact(() => requiredTestValue(half).click())
    expect(v.playbackRate).toBe(0.5)
    expect(requiredTestValue(half).getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('button[aria-label="Full screen"]')).not.toBeNull()
  })

  it('one kept on another phone says so and is never fetched', async () => {
    useStore.setState({ user: { id: 'u1' }, config: { media: { ...CAPS, sets: true } } })
    const host = draw(() => <FormVideoPlayer m={video(2, { local: true })} />)
    await settle()
    expect(host.querySelector('video')).toBeNull()
    expect(host.textContent).toContain('On the phone that filmed it')
  })

  it('Remove asks once more, and Film again is offered when asked for', async () => {
    const removed = vi.fn()
    const refilm = vi.fn()
    const host = draw(() => <FormVideoPlayer m={video(3)} onRemove={removed} onRefilm={refilm} />)
    interact(() => $(host, 'button[aria-label="Film again"]').click())
    expect(refilm).toHaveBeenCalledOnce()
    interact(() => $(host, 'button[aria-label="Remove video"]').click())
    expect(host.textContent).toContain('Remove this video?')
    const remove = [...host.querySelectorAll<HTMLButtonElement>('.fv-ask button')].find(
      (b) => b.textContent === 'Remove',
    )
    interact(() => requiredTestValue(remove).click())
    expect(removed).toHaveBeenCalledOnce()
    expect(host.querySelector('.fv-ask')).toBeNull()
    await settle()
  })
})
