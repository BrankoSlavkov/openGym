/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The workout list held still while finished tiles fold (#642), in Solid (migration-plan.md, E1; the
// same cases as WorkoutScrollAnchor.test.tsx). Tiles carry their page position in data-top and
// data-height; a signal change folds them and the anchor must put the page back.
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { createRenderEffect, createSignal, For } from 'solid-js'
import { requiredTestValue } from '../test-required.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import WorkoutScrollAnchor from './WorkoutScrollAnchor.solid.tsx'

type Tile = [key: string, top: number, height: number]

let root: TestRoot, host: HTMLDivElement, scrollY: number, pageHeight: number, nextHeight: number
let setState: (v: { collapsed: string; tiles: Tile[] }) => void
// oxlint-disable-next-line typescript/unbound-method -- put back as it was after each test.
const originalRect = Element.prototype.getBoundingClientRect
const originalScrollTo = window.scrollTo
const anchorEl = () => requiredTestValue(host.firstElementChild as HTMLElement | null)
const paddingBottom = () => anchorEl()?.style.paddingBottom ?? ''
const height = () => pageHeight + (parseFloat(paddingBottom()) || 0)
const tile = (key: string) => requiredTestValue(host.querySelector<HTMLElement>(`[data-unit-key="${key}"]`))
const tileTop = (key: string) => tile(key).getBoundingClientRect().top
const rect = (top: number, h: number) =>
  ({ top, bottom: top + h, left: 0, right: 0, x: 0, y: top, width: 0, height: h, toJSON: () => ({}) }) as DOMRect

beforeEach(() => {
  scrollY = 800
  pageHeight = 2400
  nextHeight = 2400
  document.body.innerHTML = ''
  document.body.style.position = ''
  document.body.style.top = ''
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 })
  Object.defineProperty(window, 'scrollX', { configurable: true, value: 0 })
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => Math.min(scrollY, Math.max(0, height() - 600)),
  })
  Object.defineProperty(document.body, 'scrollHeight', { configurable: true, get: height })
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: height })
  window.scrollTo = vi.fn((opts?: ScrollToOptions | number) => {
    if (typeof opts === 'object') scrollY = opts.top ?? scrollY
  }) as typeof window.scrollTo
  Element.prototype.getBoundingClientRect = function (this: Element) {
    if (this.className === 'whdr') return rect(0, 80)
    const offset = document.body.style.position === 'fixed' ? parseFloat(document.body.style.top) : -window.scrollY
    return rect(Number(this.getAttribute('data-top') || 0) + offset, Number(this.getAttribute('data-height') || 0))
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})

afterEach(() => {
  interact(() => root.unmount())
  Element.prototype.getBoundingClientRect = originalRect
  window.scrollTo = originalScrollTo
})

function List(props: { tiles: Tile[] }) {
  // Changing the height once the tiles have changed models the browser clamping scrollY when the
  // page shrinks. Made after the anchor's own effect, so it applies after the anchor has measured.
  createRenderEffect(
    () => props.tiles,
    () => {
      pageHeight = nextHeight
    },
  )
  return (
    <div class="workout-list">
      <For each={props.tiles} keyed={(t) => t[0]}>
        {(t) => <section class="wl-unit" data-unit-key={t()[0]} data-top={t()[1]} data-height={t()[2]} />}
      </For>
    </div>
  )
}

/** The first call mounts; later ones change the collapsed keys and tiles in one go. */
function render(collapsed: string, tiles: Tile[], next = pageHeight) {
  nextHeight = next
  if (setState) {
    interact(() => setState({ collapsed, tiles }))
    return
  }
  const [state, set] = createSignal({ collapsed, tiles })
  setState = set
  interact(() =>
    root.render(() => (
      <WorkoutScrollAnchor collapsed={state().collapsed}>
        <div class="whdr" />
        <List tiles={state().tiles} />
      </WorkoutScrollAnchor>
    )),
  )
}
beforeEach(() => {
  setState = undefined as unknown as typeof setState
})

it('keeps the visible tile at the same pixel when a completed tile above it collapses', () => {
  render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  const top = tileTop('1')
  render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  expect(tileTop('1')).toBe(top)
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 300, left: 0, behavior: 'instant' })
})

it('keeps a folding tile in view under the header and moves the next tile up (#642)', () => {
  scrollY = 600
  render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  expect(tileTop('0')).toBe(80)
  expect(tileTop('1')).toBe(280)
})

it('keeps a folding tile at its own pixel when its top was visible (#642)', () => {
  scrollY = 0
  render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  render('0', [
    ['0', 100, 120],
    ['1', 220, 650],
  ])
  expect(tileTop('0')).toBe(100)
  expect(tileTop('1')).toBe(220)
  expect(tile('1').style.marginTop).toBe('')
})

it('reserves only enough space to avoid a page-end clamp, then reclaims it on expansion', () => {
  pageHeight = 1400
  render(
    '',
    [
      ['0', 100, 700],
      ['1', 800, 400],
    ],
    1400,
  )
  const top = tileTop('1')
  render(
    '0',
    [
      ['0', 100, 100],
      ['1', 200, 400],
    ],
    700,
  )
  expect(tileTop('1')).toBe(top)
  expect(paddingBottom()).toBe('100px')
  render(
    '',
    [
      ['0', 100, 700],
      ['1', 800, 400],
    ],
    1400,
  )
  expect(tileTop('1')).toBe(top)
  expect(paddingBottom()).toBe('')
})

it('never leaves a gap before the next tile at the page start (#642)', () => {
  scrollY = 400
  render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  render('0', [
    ['0', 100, 100],
    ['1', 200, 650],
  ])
  expect(window.scrollY).toBe(20)
  expect(tileTop('1')).toBe(tileTop('0') + 100)
})

it('updates the locked body offset while the Layout sheet is open', () => {
  document.body.style.position = 'fixed'
  document.body.style.top = '-800px'
  render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  const top = tileTop('1')
  render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  expect(tileTop('1')).toBe(top)
  expect(document.body.style.top).toBe('-300px')
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('does not scroll when a collapse below the viewport leaves its top unchanged', () => {
  render('', [
    ['0', 100, 700],
    ['1', 800, 650],
    ['2', 1500, 700],
  ])
  render('2', [
    ['0', 100, 700],
    ['1', 800, 650],
    ['2', 1500, 100],
  ])
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('ignores unrelated updates and mounting a restored collapsed session', () => {
  render('0', [
    ['0', 100, 100],
    ['1', 200, 1000],
  ])
  render('0', [
    ['0', 100, 100],
    ['1', 200, 1000],
  ])
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('cancels an older sheet correction when restoring the workout anchor', () => {
  const cancel = vi.fn()
  window.addEventListener('workout-scroll-anchor', cancel)
  render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  window.removeEventListener('workout-scroll-anchor', cancel)
  expect(cancel).toHaveBeenCalledOnce()
})

it('leaves no blank strip when a tile at the page end folds while scrolled to the bottom (Discord)', () => {
  scrollY = 1800
  render('', [
    ['0', 100, 700],
    ['1', 800, 700],
    ['2', 1500, 900],
  ])
  render(
    '2',
    [
      ['0', 100, 700],
      ['1', 800, 700],
      ['2', 1500, 100],
    ],
    1600,
  )
  expect(paddingBottom()).toBe('')
  expect(window.scrollY).toBe(1000)
  expect(tileTop('2')).toBe(500)
  expect(tileTop('2') + 100).toBeLessThanOrEqual(window.innerHeight)
})

it('turns the browser’s own scroll anchoring off when asked', () => {
  const [on, setOn] = createSignal(false)
  interact(() =>
    root.render(() => (
      <WorkoutScrollAnchor collapsed="" enabled={on()}>
        <div />
      </WorkoutScrollAnchor>
    )),
  )
  expect(anchorEl().style.overflowAnchor).toBe('')
  interact(() => setOn(true))
  expect(anchorEl().classList.contains('narrow')).toBe(true)
  expect(anchorEl().style.getPropertyValue('overflow-anchor')).toBe('none')
})
