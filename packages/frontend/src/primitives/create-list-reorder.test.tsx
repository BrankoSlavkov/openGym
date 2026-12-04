/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// createListReorder: the held row follows the finger, the rows it passes slide out of its way,
// letting go commits one move; the arrow keys on a handle move a row one place.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { For, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/web'
import { moved } from '../lib/list-reorder-core.ts'
import { createListReorder } from './create-list-reorder.ts'

let dispose: (() => void) | undefined
afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.innerHTML = ''
})

// Rows 40 px tall, 10 px apart: tops at 0, 50, 100.
function mount(initial = ['a', 'b', 'c'], onMoveSpy = vi.fn(), rowClick = vi.fn()) {
  const [items, setItems] = createSignal(initial)
  const onMove = (from: number, to: number) => {
    onMoveSpy(from, to)
    setItems((list) => moved(list, from, to))
  }
  const host = document.body.appendChild(document.createElement('div'))
  let r!: ReturnType<typeof createListReorder>
  dispose = render(() => {
    r = createListReorder(() => items().length, onMove)
    return (
      <div ref={r.listRef}>
        <For each={items()}>
          {(x, i) => (
            <div data-reorder-row data-id={x} style={r.rowStyle(i())} onClick={() => rowClick(x)}>
              {x}
              <button {...r.handle(i)} aria-label={'Move ' + x} />
            </div>
          )}
        </For>
        <p>not a row</p>
      </div>
    )
  }, host)
  flush()
  const rows = () => [...host.querySelectorAll<HTMLElement>('[data-reorder-row]')]
  rows().forEach((row, k) => {
    row.getBoundingClientRect = () => ({ top: k * 50, height: 40, left: 0, width: 100 }) as DOMRect
  })
  const handleOf = (id: string) => host.querySelector<HTMLButtonElement>(`[aria-label="Move ${id}"]`)!
  return { rows, handleOf, onMove: onMoveSpy, items, drag: () => r.drag() }
}

const pointer = (el: Element, type: string, clientY: number) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, button: 0, clientY }))

describe('createListReorder', () => {
  it('drags a row down past two others, the passed rows slide up, letting go moves it', () => {
    const t = mount()
    const h = t.handleOf('a')
    expect(h.hasAttribute('data-reorder-handle')).toBe(true)
    pointer(h, 'pointerdown', 10)
    flush()
    expect(t.drag()).toEqual({ from: 0, to: 0, dy: 0, stride: 50 })
    pointer(h, 'pointermove', 120)
    flush()
    expect(t.drag()).toEqual({ from: 0, to: 2, dy: 110, stride: 50 })
    const [a, b, c] = t.rows()
    expect(a!.style.transform).toBe('translateY(110px)')
    expect(a!.style.zIndex).toBe('2')
    expect(b!.style.transform).toBe('translateY(-50px)')
    expect(c!.style.transform).toBe('translateY(-50px)')
    pointer(h, 'pointerup', 120)
    flush()
    expect(t.onMove).toHaveBeenCalledWith(0, 2)
    expect(t.items()).toEqual(['b', 'c', 'a'])
    expect(t.drag()).toBe(null)
    expect(t.rows().every((row) => !row.style.transform)).toBe(true)
  })

  it('a drag that lands where it started, or is cancelled, moves nothing', () => {
    const t = mount()
    const h = t.handleOf('b')
    pointer(h, 'pointerdown', 60)
    pointer(h, 'pointermove', 65)
    pointer(h, 'pointerup', 65)
    pointer(h, 'pointerdown', 60)
    pointer(h, 'pointermove', 200)
    h.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 7 }))
    flush()
    expect(t.onMove).not.toHaveBeenCalled()
    expect(t.drag()).toBe(null)
  })

  it('the arrow keys move a row one place, never past either end, and follow it after a move', () => {
    const t = mount()
    const key = (id: string, k: string) =>
      t.handleOf(id).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
    key('a', 'ArrowUp')
    key('c', 'ArrowDown')
    key('b', 'Enter')
    expect(t.onMove).not.toHaveBeenCalled()
    key('a', 'ArrowDown')
    flush()
    expect(t.items()).toEqual(['b', 'a', 'c'])
    key('a', 'ArrowDown') // 'a' is now second: its handle knows
    flush()
    expect(t.onMove).toHaveBeenLastCalledWith(1, 2)
    expect(t.items()).toEqual(['b', 'c', 'a'])
  })

  it('a tap on the handle stays the handle’s', () => {
    const row = vi.fn()
    const t = mount(undefined, undefined, row)
    t.handleOf('a').click()
    expect(row).not.toHaveBeenCalled()
    t.rows()[0]!.click()
    expect(row).toHaveBeenCalledWith('a')
  })
})
