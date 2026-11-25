import { requiredTestValue } from '../test-required.ts'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { parseHTML } from 'linkedom'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import WorkoutScrollAnchor from './WorkoutScrollAnchor.tsx'
import { $ } from '../test-dom.test-util.ts'

let root: import('react-dom/client').Root, container: HTMLElement | null, dom: ReturnType<typeof parseHTML>['window'], scrollY: number, pageHeight: number
const paddingBottom = () => { const element = container?.firstElementChild; return element instanceof HTMLElement ? element.style.paddingBottom : '' }
const height = () => pageHeight + (parseFloat(paddingBottom()) || 0)
const tileTop = (key: string) => $(requiredTestValue(container), `[data-unit-key="${key}"]`).getBoundingClientRect().top

function rect(top: number, height: number): DOMRect {
  return { top, bottom: top + height, left: 0, right: 0, x: 0, y: top, width: 0, height, toJSON: () => ({ top, height }) }
}

beforeEach(() => {
  dom = parseHTML('<html><body><div id="root"></div></body></html>').window
  Object.assign(globalThis, { ["window"]: dom })
  Object.assign(globalThis, { ["document"]: dom.document })
  for (const key of ['HTMLElement', 'Node', 'Element', 'Event']) Object.assign(globalThis, { [key]: Reflect.get(dom, key) })
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  scrollY = 800
  pageHeight = 2400
  dom.innerHeight = 600
  dom.scrollX = 0
  Object.defineProperty(dom, 'scrollY', {
    configurable: true,
    get: () => Math.min(scrollY, Math.max(0, height() - 600)),
  })
  Object.defineProperty(document.body, 'scrollHeight', { configurable: true, get: height })
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: height })
  dom.scrollTo = vi.fn(({ top }) => {
    scrollY = top
  })
  dom.Element.prototype.getBoundingClientRect = function () {
    if (this.className === 'whdr') return rect(0, 80)
    const offset = document.body.style.position === 'fixed' ? parseFloat(document.body.style.top) : -window.scrollY
    const top = Number(this.getAttribute('data-top') || 0) + offset + (parseFloat(this instanceof HTMLElement ? this.style.marginTop : '') || 0)
    return rect(top, Number(this.getAttribute('data-height') || 0))
  }
  container = document.getElementById('root')
  root = createRoot(requiredTestValue(container))
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
})

async function render(collapsed: string, tiles: [string, number, number][], nextHeight = pageHeight) {
  // Changing height during commit models the browser clamping scrollY when the page shrinks.
  const committed = (el: HTMLDivElement | null) => {
    if (el) pageHeight = nextHeight
  }
  await act(async () => {
    root.render(
      <WorkoutScrollAnchor collapsed={collapsed}>
        <div className="whdr" />
        <div className="workout-list" ref={committed}>
          {tiles.map(([key, top, height]) => (
            <section className="wl-unit" key={key} data-unit-key={key} data-top={top} data-height={height} />
          ))}
        </div>
      </WorkoutScrollAnchor>,
    )
  })
}

it('keeps the visible tile at the same pixel when a completed tile above it collapses', async () => {
  await render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  const top = tileTop('1')
  await render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  expect(tileTop('1')).toBe(top)
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 300, left: 0, behavior: 'instant' })
})

it('keeps a folding tile in view under the header and moves the next tile up (#642)', async () => {
  scrollY = 600
  await render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  await render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  expect(tileTop('0')).toBe(80)
  expect(tileTop('1')).toBe(280)
})

it('keeps a folding tile at its own pixel when its top was visible (#642)', async () => {
  scrollY = 0
  await render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  await render('0', [
    ['0', 100, 120],
    ['1', 220, 650],
  ])
  expect(tileTop('0')).toBe(100)
  expect(tileTop('1')).toBe(220)
  expect($(requiredTestValue(container), '[data-unit-key="1"]').style.marginTop).toBe('')
})

it('reserves only enough space to avoid a page-end clamp, then reclaims it on expansion', async () => {
  await render(
    '',
    [
      ['0', 100, 700],
      ['1', 800, 400],
    ],
    1400,
  )
  const top = tileTop('1')
  await render(
    '0',
    [
      ['0', 100, 100],
      ['1', 200, 400],
    ],
    700,
  )
  expect(tileTop('1')).toBe(top)
  expect(requiredTestValue(requiredTestValue(container).firstElementChild as HTMLElement | null).style.paddingBottom).toBe('100px')
  await render(
    '',
    [
      ['0', 100, 700],
      ['1', 800, 400],
    ],
    1400,
  )
  expect(tileTop('1')).toBe(top)
  expect(requiredTestValue(requiredTestValue(container).firstElementChild as HTMLElement | null).style.paddingBottom).toBe('')
})

it('never leaves a gap before the next tile at the page start (#642)', async () => {
  scrollY = 400
  await render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  await render('0', [
    ['0', 100, 100],
    ['1', 200, 650],
  ])
  expect(window.scrollY).toBe(20)
  expect(tileTop('1')).toBe(tileTop('0') + 100)
  expect($(requiredTestValue(container), '[data-unit-key="1"]').style.marginTop).toBe('')
})

it('updates the locked body offset while the Layout sheet is open', async () => {
  document.body.style.position = 'fixed'
  document.body.style.top = '-800px'
  await render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  const top = tileTop('1')
  await render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  expect(tileTop('1')).toBe(top)
  expect(document.body.style.top).toBe('-300px')
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('does not scroll when a collapse below the viewport leaves its top unchanged', async () => {
  await render('', [
    ['0', 100, 700],
    ['1', 800, 650],
    ['2', 1500, 700],
  ])
  await render('2', [
    ['0', 100, 700],
    ['1', 800, 650],
    ['2', 1500, 100],
  ])
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('ignores unrelated updates and mounting a restored collapsed session', async () => {
  await render('0', [
    ['0', 100, 100],
    ['1', 200, 1000],
  ])
  await render('0', [
    ['0', 100, 100],
    ['1', 200, 1000],
  ])
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('cancels an older sheet correction when restoring the workout anchor', async () => {
  const cancel = vi.fn()
  window.addEventListener('workout-scroll-anchor', cancel)
  await render('', [
    ['0', 100, 700],
    ['1', 800, 650],
  ])
  await render('0', [
    ['0', 100, 200],
    ['1', 300, 650],
  ])
  expect(cancel).toHaveBeenCalledOnce()
})

it('leaves no blank strip when a tile at the page end folds while scrolled to the bottom (Discord)', async () => {
  // Scrolled all the way down, a finished exercise at the end of the list folds. Holding its top
  // would need trailing space under it; letting the page settle keeps its summary in view instead.
  scrollY = 1800
  await render('', [
    ['0', 100, 700],
    ['1', 800, 700],
    ['2', 1500, 900],
  ])
  await render(
    '2',
    [
      ['0', 100, 700],
      ['1', 800, 700],
      ['2', 1500, 100],
    ],
    1600,
  )
  expect(requiredTestValue(requiredTestValue(container).firstElementChild as HTMLElement | null).style.paddingBottom).toBe('')
  expect(window.scrollY).toBe(1000)
  expect(tileTop('2')).toBe(500)
  expect(tileTop('2') + 100).toBeLessThanOrEqual(window.innerHeight)
})
