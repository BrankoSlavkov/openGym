// @vitest-environment happy-dom
// createListScroll: the chips follow the marker, then the exercise at the top while the list is
// open; opening the list (or List ↔ Compact) scrolls to the current exercise a frame later.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal, flush, type Accessor } from 'solid-js'
import { box } from './box.ts'
import { createListScroll } from './createListScroll.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'

function listEl() {
  const el = document.body.appendChild(document.createElement('div'))
  ;[-300, 300].forEach((top, i) => {
    const u = el.appendChild(document.createElement('div'))
    u.className = 'wl-unit' + (i === 0 ? ' cur' : '')
    u.dataset.exidx = String(i + 3)
    u.getBoundingClientRect = () => ({ top, bottom: top + 200, height: 200 }) as DOMRect
  })
  return el
}

let unmount = () => {}
beforeEach(() => {
  vi.useFakeTimers()
  window.innerHeight = 800
})
afterEach(() => {
  unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
})

function setup(view = 'list') {
  const [cur, setCur] = createSignal(0)
  const [workoutView, setView] = createSignal(view)
  const listMode = () => workoutView() === 'list' || workoutView() === 'compact'
  const list = listEl()
  const scrollToUnit = vi.fn()
  let visible!: Accessor<number>
  unmount = mountPrimitive(() => {
    ;[visible] = createListScroll({
      workoutId: () => 'w',
      cur,
      listMode,
      workoutView,
      hdrRef: box<HTMLElement | null>(null),
      listRef: box<HTMLElement | null>(list),
      scrollToUnit,
    })
  })
  return { setCur, setView, scrollToUnit, visible: () => visible(), list }
}

describe('createListScroll', () => {
  it('scrolls to the current exercise a frame after opening, and again on List to Compact', () => {
    const s = setup()
    vi.advanceTimersByTime(20)
    expect(s.scrollToUnit).toHaveBeenCalledWith(s.list.querySelector('.wl-unit.cur'))
    s.setView('compact')
    flush()
    vi.advanceTimersByTime(20)
    expect(s.scrollToUnit).toHaveBeenCalledTimes(2)
  })

  it('lights up the exercise at the top after a scroll, and the marker when it moves', () => {
    const s = setup()
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(20)
    flush()
    expect(s.visible()).toBe(4)
    s.setCur(2)
    flush()
    expect(s.visible()).toBe(2)
  })

  it('neither scrolls nor watches in Cards', () => {
    const s = setup('cards')
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(20)
    flush()
    expect(s.visible()).toBe(0)
    expect(s.scrollToUnit).not.toHaveBeenCalled()
  })

  it('stops watching when the screen goes', () => {
    const s = setup()
    unmount()
    unmount = () => {}
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(20)
    expect(s.visible()).toBe(0)
  })
})
