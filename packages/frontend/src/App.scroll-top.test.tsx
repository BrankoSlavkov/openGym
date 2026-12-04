/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Back to the top, in the app itself: the floating button over a long page, the re-tapped tab,
// neither of them on the workout screen, and the route's remembered scroll position untouched.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { cancelGlideCheck } from './lib/scroll-top.ts'
import App from './App.solid.tsx'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from './test-mount.ts'

vi.mock('./lib/sound.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./lib/sound.ts')>()),
  setPlayOnSilent: vi.fn(),
  setVibrate: vi.fn(),
  setAlarmBuzzer: vi.fn(),
}))
vi.mock('./lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/api.ts')>()
  return { ...actual, api: vi.fn(() => Promise.resolve({})), beacon: vi.fn() }
})

// The shell fetches Plan as it loads (solid-views.ts) and nothing here waits for it: on a busy machine
// the file ended first, and the import failed the run after the environment was gone.
afterAll(async () => {
  await import('./views/Plan.solid.tsx')
}, 60_000)

let host: HTMLElementTagNameMap['div']
let root: TestRoot
let originalS: ProfileState
let scrolls: (ScrollToOptions | [number | undefined, number?] | number | undefined)[]
const scrolledTo = async (y: number) => {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
  await interactAsync(async () => {
    window.dispatchEvent(new Event('scroll'))
  })
}
const frame = () =>
  interactAsync(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  })
const tap = async (el: Element | null | undefined) => {
  if (!(el instanceof HTMLElement)) throw new Error('Expected a clickable element')
  await interactAsync(async () => {
    el.click()
  })
  await frame()
}
const appear = async (find: string | (() => Element | null | undefined)) => {
  const get = typeof find === 'string' ? () => document.querySelector<HTMLElement>(find) : find
  for (let i = 0; i < 500 && !get(); i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 10))
    })
  const el = get()
  if (!el) throw new Error('Expected the route content to appear')
  return el
}
const start = async (hash: string, S: ProfileState = structuredClone(DEF)) => {
  useStore.setState({ S })
  window.location.hash = hash
  await interactAsync(async () => {
    root.render(() => <App />)
  })
}

beforeEach(() => {
  originalS = useStore.getState().S
  localStorage.setItem('gym_guest', '1')
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  scrolls = []
  // window.scrollTo(x, y) from the route restore, window.scrollTo({ top }) from the way back up.
  window.scrollTo = vi.fn((x?: number | ScrollToOptions, y?: number) => {
    const top = typeof x === 'object' ? x.top : y
    scrolls.push(typeof x === 'object' ? x : [x, y])
    Object.defineProperty(window, 'scrollY', { configurable: true, value: top })
  })
})
afterEach(() => {
  cancelGlideCheck()
  void interact(() => root.unmount())
  host.remove()
  useUI.getState().stopRest?.()
  useStore.setState({ S: originalS })
  localStorage.removeItem('gym_guest')
})

describe('on a long page', () => {
  it('the button comes in far down, and a tap glides to the top', async () => {
    await start('#/stats')
    await appear('#app .hdr button[aria-label="History"]')
    expect(document.querySelector<HTMLElement>('#totop.on')).toBeNull()
    await scrolledTo(2400)
    expect(document.querySelector<HTMLElement>('#totop.on')).toBeTruthy()
    await tap(document.querySelector<HTMLElement>('#totop'))
    expect(scrolls.at(-1)).toEqual({ top: 0, left: 0, behavior: 'smooth' })
    expect(document.querySelector<HTMLElement>('#totop.on')).toBeNull()
  })

  // beta 11-08: from the very bottom the tap did nothing on the iPhone. Taking the bottom
  // room away with the button shortened the page under the glide, and WebKit dropped it.
  it('keeps the bottom room while the page glides up, and lets it go near the top', async () => {
    window.scrollTo = vi.fn((x?: number | ScrollToOptions) => {
      scrolls.push(x)
    }) // a glide: nothing moves yet
    await start('#/stats')
    await appear('#app .hdr button[aria-label="History"]')
    await scrolledTo(2400)
    expect(document.body.classList.contains('totop-on')).toBe(true)
    await tap(document.querySelector<HTMLElement>('#totop'))
    expect(document.querySelector<HTMLElement>('#totop.on')).toBeNull()
    expect(document.body.classList.contains('totop-on')).toBe(true)
    await scrolledTo(100)
    expect(document.body.classList.contains('totop-on')).toBe(false)
  })

  it('the tab you are on, tapped again, glides to the top too', async () => {
    await start('#/stats')
    await appear('#app .hdr button[aria-label="History"]')
    await scrolledTo(1500)
    await tap(
      [...document.querySelectorAll<HTMLButtonElement>('#tabbar button')].find((b) => b.textContent === 'Stats'),
    )
    expect(window.location.hash).toBe('#/stats')
    expect(scrolls.at(-1)).toEqual({ top: 0, left: 0, behavior: 'smooth' })
  })

  it('leaves the remembered position alone: back from History lands where Stats was', async () => {
    await start('#/stats')
    await appear('#app .hdr button[aria-label="History"]')
    await scrolledTo(3000)
    await tap(document.querySelector<HTMLButtonElement>('#app .hdr button[aria-label="History"]'))
    expect(window.location.hash).toBe('#/history')
    expect(scrolls.at(-1)).toEqual([0, 0])
    await tap(await appear('#app [data-back]'))
    expect(window.location.hash).toBe('#/stats')
    expect(scrolls.at(-1)).toEqual([0, 3000])
  })
})

it('never shows inside a workout', async () => {
  const S: ProfileState = structuredClone(DEF)
  S.sound = false
  S.active = {
    id: 'test',
    name: 'Test',
    start: Date.now(),
    cur: 0,
    entries: [{ id: '1001', target: { mode: 'reps' }, sets: [{ w: 10, r: 5, done: false }] }],
  }
  await start('#/workout', S)
  await scrolledTo(6000)
  expect(document.querySelector<HTMLElement>('#totop')).toBeNull()
  expect(document.body.classList.contains('totop-on')).toBe(false)
})
