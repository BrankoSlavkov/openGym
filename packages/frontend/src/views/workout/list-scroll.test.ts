// @vitest-environment happy-dom
// The list's own scrolling: the exercise at the top of the screen (once a frame, not for the
// header's own sideways scroll), and the next-frame scroll to the current exercise.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { box } from './box.ts'
import { firstVisibleUnit, nextFrame, scrollToCurrentUnit, watchVisibleUnit } from './list-scroll.ts'

function list(tops: number[]) {
  const el = document.body.appendChild(document.createElement('div'))
  tops.forEach((top, i) => {
    const u = el.appendChild(document.createElement('div'))
    u.className = 'wl-unit' + (i === 1 ? ' cur' : '')
    u.dataset.exidx = String(i * 2)
    u.getBoundingClientRect = () => ({ top, bottom: top + 200, height: 200 }) as DOMRect
  })
  return el
}
const header = () => {
  const h = document.body.appendChild(document.createElement('div'))
  h.getBoundingClientRect = () => ({ top: 0, bottom: 100 }) as DOMRect
  return h
}

beforeEach(() => {
  vi.useFakeTimers()
  window.innerHeight = 800
})
afterEach(() => {
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('list scroll', () => {
  it('finds the first exercise below the header line', () => {
    expect(firstVisibleUnit(header(), list([-300, -50, 400]))).toBe(2)
    expect(firstVisibleUnit(header(), list([-300, -200, 900]))).toBeUndefined()
  })

  it('reports the exercise at the top once a frame after a scroll, not for the header', () => {
    const hdr = header()
    const seen = vi.fn()
    const stop = watchVisibleUnit(box<HTMLElement | null>(hdr), box<HTMLElement | null>(list([-300, -50, 400])), seen)
    hdr.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(20)
    expect(seen).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(20)
    expect(seen.mock.calls).toEqual([[2]])
    stop()
    window.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(20)
    expect(seen).toHaveBeenCalledTimes(1)
  })

  it('scrolls to the current exercise in the next frame, and not once cancelled', () => {
    const l = list([0, 300])
    const scrollToUnit = vi.fn()
    scrollToCurrentUnit(box<HTMLElement | null>(l), scrollToUnit)
    expect(scrollToUnit).not.toHaveBeenCalled()
    vi.advanceTimersByTime(20)
    expect(scrollToUnit).toHaveBeenCalledWith(l.querySelector('.wl-unit.cur'))
    const cancel = nextFrame(scrollToUnit)
    cancel()
    vi.advanceTimersByTime(20)
    expect(scrollToUnit).toHaveBeenCalledTimes(1)
  })
})
