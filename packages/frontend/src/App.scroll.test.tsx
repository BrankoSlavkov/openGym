/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The route's scroll restore on the very first load. A fresh load arrives as a POP with nothing
// remembered, and used to scroll to the top a frame later — on top of a scroll a view had made on
// mount (the superset card centring its row, views/Workout.tsx), cutting a smooth scroll off. It
// goes to the top now, in the same pass, so a view's own scroll runs after it and stands.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import App from './App.solid.tsx'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from './test-mount.ts'

vi.mock('./lib/sound.ts', () => ({ setPlayOnSilent: vi.fn(), setVibrate: vi.fn(), setAlarmBuzzer: vi.fn() }))
vi.mock('./lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/api.ts')>()
  return { ...actual, api: vi.fn(() => Promise.resolve({})), beacon: vi.fn() }
})

let host: HTMLElementTagNameMap['div']
let root: TestRoot
let originalS: ProfileState
let scrolls: [number | ScrollToOptions | undefined, number?][]
let frames: FrameRequestCallback[]
beforeEach(() => {
  originalS = useStore.getState().S
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  scrolls = []
  frames = []
  window.scrollTo = vi.fn((x?: number | ScrollToOptions, y?: number) => {
    scrolls.push([x, y])
  })
  // Frames never run on their own here: what is asked for now is all that has landed.
  window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
    frames.push(cb)
    return frames.length
  })
  window.cancelAnimationFrame = vi.fn()
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  useStore.setState({ S: originalS })
})

describe('the first load', () => {
  it('goes to the top now, not a frame later', async () => {
    useStore.setState({ S: JSON.parse(JSON.stringify(DEF)) })
    await interactAsync(async () => {
      root.render(() => <App />)
    })
    expect(scrolls).toContainEqual([0, 0])
    // …and no top-of-page scroll is left waiting in a frame, where it would land on a view's own.
    const before = scrolls.length
    for (const cb of frames) cb(performance.now())
    expect(scrolls.length).toBe(before)
  })
})
