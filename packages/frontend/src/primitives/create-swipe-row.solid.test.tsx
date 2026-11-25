/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// createSwipeRow: a set row swiped toward the start deletes, toward the end copies; a short swipe
// leaves it open on its button (lib/swipe-row-core.ts; the thresholds are use-swipe-row.test.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/web'
import { closeOpenRow } from '../lib/swipe-row-core.ts'
import type { SwipeOptions } from '../lib/swipe-row-core.ts'
import { createSwipeRow } from './create-swipe-row.ts'

vi.mock('../lib/sound.ts', () => ({ vibrate: vi.fn() }))

let disposers: (() => void)[] = []
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  closeOpenRow(true)
  disposers.forEach((d) => d())
  disposers = []
  document.body.innerHTML = ''
  vi.useRealTimers()
})

function Row(props: { options: () => SwipeOptions; side?: (s: string | null) => void; id: string }) {
  const sw = createSwipeRow(props.options)
  return (
    <div ref={sw.outerRef} class="swrow" data-id={props.id} data-open={sw.openSide() ?? ''} {...sw.handlers}>
      <div ref={sw.delRef} class="swpane del" />
      <div ref={sw.cpRef} class="swpane cp" />
      <div ref={sw.frontRef} class="front">
        <button>tick</button>
      </div>
    </div>
  )
}

function mount(options: () => SwipeOptions, id = 'a') {
  const host = document.body.appendChild(document.createElement('div'))
  disposers.push(render(() => <Row options={options} id={id} />, host))
  flush()
  const outer = host.querySelector<HTMLDivElement>('.swrow')!
  Object.defineProperty(outer, 'clientWidth', { value: 300, configurable: true })
  // happy-dom's animations never finish under fake timers: the row collapses without one.
  Object.defineProperty(outer, 'animate', { value: undefined, configurable: true })
  return outer
}

const pointer = (el: Element, type: string, clientX: number, clientY = 100, pointerType = 'touch') =>
  el.dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType, clientX, clientY }),
  )

/** A touch from x0 to x1 in a few moves, then released. */
function swipe(el: Element, x0: number, x1: number, { release = true } = {}) {
  pointer(el, 'pointerdown', x0)
  const steps = 4
  for (let k = 1; k <= steps; k++) pointer(el, 'pointermove', x0 + ((x1 - x0) * k) / steps)
  if (release) pointer(el, 'pointerup', x1)
  flush()
}

describe('createSwipeRow', () => {
  it('a short swipe toward the start leaves the row open on delete; a closeKey change shuts it', () => {
    const [key, setKey] = createSignal(0)
    const onCommit = vi.fn()
    const outer = mount(() => ({ onCommit, closeKey: key() }))
    swipe(outer, 200, 110)
    expect(outer.dataset.open).toBe('delete')
    expect(outer.querySelector<HTMLElement>('.del')!.style.width).toBe('76px')
    expect(onCommit).not.toHaveBeenCalled()
    setKey(1)
    flush()
    expect(outer.dataset.open).toBe('')
    expect(outer.querySelector<HTMLElement>('.del')!.style.width).toBe('0px')
  })

  it('a long swipe toward the start deletes, toward the end copies', () => {
    const onCommit = vi.fn()
    const outer = mount(() => ({ onCommit }))
    swipe(outer, 300, 60)
    vi.advanceTimersByTime(1000)
    expect(onCommit).toHaveBeenCalledWith('delete')
    onCommit.mockClear()
    const other = mount(() => ({ onCommit }), 'b')
    swipe(other, 100, 250)
    vi.advanceTimersByTime(1000)
    expect(onCommit).toHaveBeenCalledWith('copy')
  })

  it('a blocked delete rubber-bands and says so instead of acting', () => {
    const onCommit = vi.fn()
    const onBlocked = vi.fn()
    const outer = mount(() => ({ onCommit, onBlocked, canDelete: false }))
    swipe(outer, 300, 60)
    expect(onBlocked).toHaveBeenCalledTimes(1)
    expect(onCommit).not.toHaveBeenCalled()
    expect(outer.classList.contains('flash-red')).toBe(true)
  })

  it('leaves vertical touches, mouse drags, the screen edge and a refused canSwipe alone', () => {
    const onStart = vi.fn()
    const [can, setCan] = createSignal(true)
    const outer = mount(() => ({ onStart, canSwipe: () => can() }))
    pointer(outer, 'pointerdown', 200, 100)
    pointer(outer, 'pointermove', 202, 140) // a scroll
    pointer(outer, 'pointermove', 100, 140)
    pointer(outer, 'pointerup', 100, 140)
    swipe(outer, 10, 150) // the back gesture's edge
    pointer(outer, 'pointerdown', 200, 100, 'mouse')
    pointer(outer, 'pointermove', 100, 100, 'mouse')
    pointer(outer, 'pointerup', 100, 100, 'mouse')
    setCan(false)
    flush()
    swipe(outer, 200, 110)
    expect(onStart).not.toHaveBeenCalled()
    expect(outer.dataset.open).toBe('')
    setCan(true)
    flush()
    swipe(outer, 200, 110)
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('one open row at a time, and the click a swipe leaves behind is swallowed', () => {
    const a = mount(() => ({}), 'a')
    const b = mount(() => ({}), 'b')
    swipe(a, 200, 110)
    expect(a.dataset.open).toBe('delete')
    const tick = vi.fn()
    b.querySelector('button')!.addEventListener('click', tick)
    b.querySelector('button')!.click() // the swipe's own click
    expect(tick).not.toHaveBeenCalled()
    swipe(b, 100, 190)
    flush()
    expect(b.dataset.open).toBe('copy')
    expect(a.dataset.open).toBe('')
  })

  it('a locked swipe keeps the page from scrolling under it', () => {
    const onCommit = vi.fn()
    const outer = mount(() => ({ onCommit }))
    swipe(outer, 200, 100, { release: false })
    const move = new TouchEvent('touchmove', { cancelable: true, bubbles: true })
    outer.dispatchEvent(move)
    expect(move.defaultPrevented).toBe(true)
    pointer(outer, 'pointerup', 100)
    flush()
    expect(outer.dataset.open).toBe('delete')
  })
})
