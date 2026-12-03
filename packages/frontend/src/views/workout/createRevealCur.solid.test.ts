// @vitest-environment happy-dom
// createRevealCur: when the marker moves after a finishing tick, the new current unit glides up
// if it sits low; a move without the flag leaves the page alone.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import { box } from './box.ts'
import { createRevealCur } from './createRevealCur.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'

let unmount = () => {}
afterEach(() => {
  unmount()
  document.body.innerHTML = ''
})

describe('createRevealCur', () => {
  it('reveals on a flagged move only', () => {
    window.innerHeight = 800
    const list = document.body.appendChild(document.createElement('div'))
    const unit = list.appendChild(document.createElement('div'))
    unit.className = 'wl-unit cur'
    unit.getBoundingClientRect = () => ({ top: 700, bottom: 800 }) as DOMRect
    const [cur, setCur] = createSignal(0)
    const revealCur = box(false)
    const scrollToUnit = vi.fn()
    unmount = mountPrimitive(() =>
      createRevealCur({
        revealCur,
        cur,
        listMode: () => true,
        listRef: box<HTMLElement | null>(list),
        hdrRef: box<HTMLElement | null>(null),
        scrollToUnit,
      }),
    )
    setCur(1)
    flush()
    expect(scrollToUnit).not.toHaveBeenCalled()
    revealCur.current = true
    setCur(2)
    flush()
    expect(scrollToUnit).toHaveBeenCalledWith(unit, true)
    expect(revealCur.current).toBe(false)
  })
})
