// @vitest-environment happy-dom
// createSupersetScroll: a tick moving the marker to the partner centres the partner's row, read
// from the session as it is when the scroll runs; the marker's last index is kept in the box.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { box, type Box } from './box.ts'
import { createSupersetScroll } from './createSupersetScroll.solid.ts'
import { entryRefs } from './entry-refs.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { entry } from './workout-hooks.test-util.ts'

let unmount = () => {}
afterEach(() => unmount())

describe('createSupersetScroll', () => {
  it('scrolls the partner into view after a move within the superset', () => {
    window.innerHeight = 800
    const es: ActiveEntry[] = [entry('a', [true, false], { sg: 's' }), entry('b', [false], { sg: 's' })]
    const refs = entryRefs()
    const rows = es.map((e) => {
      const row = document.createElement('div')
      const scroll = vi.fn()
      row.scrollIntoView = scroll
      row.getBoundingClientRect = () => ({ top: 100, bottom: 140 }) as DOMRect
      refs.bindSetRef(e, e === es[0] ? 1 : 0, row)
      return scroll
    })
    const [cur, setCur] = createSignal(0)
    let lastCur!: Box<number | null>
    unmount = mountPrimitive(() => {
      lastCur = createSupersetScroll({
        entries: () => es,
        cur,
        unit: () => [0, 1],
        isSuperset: () => true,
        listMode: () => false,
        exRefs: refs.exRefs,
        setRefs: refs.setRefs,
        hdrRef: box<HTMLElement | null>(null),
        listRef: box<HTMLElement | null>(null),
      })
    })
    expect(lastCur.current).toBe(0)
    expect(rows[0]).not.toHaveBeenCalled() // on screen, and no move
    setCur(1)
    flush()
    expect(lastCur.current).toBe(1)
    expect(rows[1]).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
  })
})
