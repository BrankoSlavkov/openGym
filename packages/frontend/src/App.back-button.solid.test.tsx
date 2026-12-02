/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A tap on a page's own back button brings the page it goes to back where it was scrolled to, as
// the edge swipe back (which presses that same button) and the system back already did. Its push
// used to open the page at the top, so Stats scrolled down, then Structural balance and back,
// started over.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import App from './App.solid.tsx'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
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

let host: HTMLElementTagNameMap['div']
let root: TestRoot
let originalS: ProfileState
let scrolls: [number | ScrollToOptions | undefined, number?][]
const go = async (hash: string) => {
  await interactAsync(async () => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
}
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
// A screen loaded on demand (App.tsx lazyView) renders a few turns after its route does.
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

beforeEach(async () => {
  originalS = useStore.getState().S
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)) })
  localStorage.setItem('gym_guest', '1')
  window.location.hash = '#/stats'
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  scrolls = []
  window.scrollTo = vi.fn((x?: number | ScrollToOptions, y?: number) => {
    scrolls.push([x, y])
    Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
  })
  await interactAsync(async () => {
    root.render(() => <App />)
  })
  await appear('#app .hdr button[aria-label="History"]') // Stats loads on demand too
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  useStore.setState({ S: originalS })
  localStorage.removeItem('gym_guest')
})

describe("a page's own back button", () => {
  it('brings Stats back where it was scrolled, not at the top', async () => {
    await scrolledTo(900)
    await tap(document.querySelector<HTMLButtonElement>('#app .hdr button[aria-label="History"]'))
    expect(window.location.hash).toBe('#/history')
    expect(scrolls.at(-1)).toEqual([0, 0]) // a page you open starts at the top
    await tap(await appear('#app [data-back]'))
    expect(window.location.hash).toBe('#/stats')
    expect(scrolls.at(-1)).toEqual([0, 900])
  })

  it('takes Body measurements back to Stats, the screen it is opened from', async () => {
    await go('#/measurements')
    const back = await appear('#app [data-back]')
    expect(back.getAttribute('data-back')).toBe('/stats')
    await tap(back)
    expect(window.location.hash).toBe('#/stats')
  })

  it('a page opened at the top is remembered at the top, though no scroll event says so', async () => {
    const row = (text: string) =>
      [...document.querySelectorAll<HTMLElement>('#app button, #app [role="button"]')].find((b) =>
        b.textContent?.trim().startsWith(text),
      )
    await go('#/settings/workout')
    await scrolledTo(400) // an earlier visit, left halfway down
    await go('#/settings')
    await tap(await appear(() => row('Workout'))) // opened again: at the top
    expect(window.location.hash).toBe('#/settings/workout')
    await tap(await appear(() => row('Fine-tuning'))) // the page is a lazy Solid chunk (D3)
    await tap(document.querySelector<HTMLElement>('#app [data-back]')) // back the way it came
    expect(window.location.hash).toBe('#/settings/workout')
    expect(scrolls.at(-1)).toEqual([0, 0])
  })
})
