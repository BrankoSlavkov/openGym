// @vitest-environment happy-dom
// supersetScroll: a tick from one superset member to the next brings the partner into view (its
// row centred in Cards, its block under the header in the list); a run the marker did not cause
// scrolls only what is off screen.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { box } from './box.ts'
import { entryRefs } from './entry-refs.ts'
import { supersetScroll, type SupersetScrollInput } from './superset-scroll.ts'
import { entry } from './workout-hooks.test-util.ts'

function setup(rowTop = 2000) {
  const entries = [entry('a', [true, false], { sg: 's' }), entry('b', [true, false], { sg: 's' })]
  const refs = entryRefs()
  const els = entries.map((e) => {
    const block = document.createElement('div')
    const row = document.createElement('div')
    const blockScroll = vi.fn()
    const rowScroll = vi.fn()
    block.scrollIntoView = blockScroll
    row.scrollIntoView = rowScroll
    for (const el of [block, row]) {
      el.getBoundingClientRect = () => ({ top: rowTop, bottom: rowTop + 40 }) as DOMRect
    }
    refs.bindExRef(e, block)
    refs.bindSetRef(e, 1, row)
    return { blockScroll, rowScroll }
  })
  const hdr = document.createElement('div')
  Object.defineProperty(hdr, 'offsetHeight', { value: 90 })
  const list = document.createElement('div')
  const input = (o: Partial<SupersetScrollInput>): SupersetScrollInput => ({
    lastCur: box<number | null>(null),
    cur: 0,
    unit: [0, 1],
    isSuperset: true,
    listMode: false,
    shown: () => ({ entries, cur: o.cur ?? 0 }),
    exRefs: refs.exRefs,
    setRefs: refs.setRefs,
    hdrRef: box<HTMLElement | null>(hdr),
    listRef: box<HTMLElement | null>(list),
    ...o,
  })
  return { els, input, list }
}
afterEach(() => vi.restoreAllMocks())

describe('supersetScroll', () => {
  it('centres the partner row in Cards after a tick moves the marker', () => {
    const { els, input } = setup()
    const lastCur = box<number | null>(0)
    supersetScroll(input({ lastCur, cur: 1 }))
    expect(lastCur.current).toBe(1)
    expect(els[1]!.rowScroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
  })

  it('brings the partner block under the header in the list, fed the header height', () => {
    const { els, input, list } = setup()
    supersetScroll(input({ lastCur: box<number | null>(0), cur: 1, listMode: true }))
    expect(els[1]!.blockScroll).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
    expect(list.style.getPropertyValue('--whdr-h')).toBe('90px')
  })

  it('in the list, leaves a move from outside the unit and a run without a move alone', () => {
    const { els, input } = setup()
    supersetScroll(input({ lastCur: box<number | null>(5), cur: 1, listMode: true }))
    supersetScroll(input({ lastCur: box<number | null>(1), cur: 1, listMode: true }))
    expect(els[1]!.blockScroll).not.toHaveBeenCalled()
  })

  it('without a move, scrolls only a row off screen, and nothing outside a superset', () => {
    const off = setup(2000)
    supersetScroll(off.input({ cur: 0 }))
    expect(off.els[0]!.rowScroll).toHaveBeenCalledTimes(1)
    window.innerHeight = 800
    const on = setup(100)
    supersetScroll(on.input({ cur: 0 }))
    expect(on.els[0]!.rowScroll).not.toHaveBeenCalled()
    const lastCur = box<number | null>(0)
    supersetScroll(off.input({ lastCur, cur: 1, isSuperset: false }))
    expect(lastCur.current).toBe(1)
    expect(off.els[1]!.rowScroll).not.toHaveBeenCalled()
  })
})
