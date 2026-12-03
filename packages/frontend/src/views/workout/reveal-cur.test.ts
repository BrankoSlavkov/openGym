// @vitest-environment happy-dom
// revealCurAfterMove: takes the flag a finishing tick set; in the list, the new current unit glides
// up only when it sits under the header or low on the screen.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { box } from './box.ts'
import { revealCurAfterMove } from './reveal-cur.ts'

const at = (top: number) => ({ top, bottom: top + 100 }) as DOMRect

function setup(top: number) {
  const list = document.body.appendChild(document.createElement('div'))
  const cur = list.appendChild(document.createElement('div'))
  cur.className = 'wl-unit cur'
  cur.getBoundingClientRect = () => at(top)
  const hdr = document.createElement('div')
  hdr.getBoundingClientRect = () => ({ top: 0, bottom: 80 }) as DOMRect
  const scrollToUnit = vi.fn()
  return { cur, scrollToUnit, listRef: box<HTMLElement | null>(list), hdrRef: box<HTMLElement | null>(hdr) }
}
afterEach(() => {
  document.body.innerHTML = ''
})

describe('revealCurAfterMove', () => {
  it('glides a unit low on the screen up, and takes the flag', () => {
    window.innerHeight = 800
    const s = setup(600)
    const revealCur = box(true)
    revealCurAfterMove({ revealCur, listMode: true, ...s })
    expect(s.scrollToUnit).toHaveBeenCalledWith(s.cur, true)
    expect(revealCur.current).toBe(false)
  })

  it('leaves a unit in reach, and does nothing without the flag or outside the list', () => {
    window.innerHeight = 800
    const s = setup(200)
    revealCurAfterMove({ revealCur: box(true), listMode: true, ...s })
    const low = setup(700)
    revealCurAfterMove({ revealCur: box(false), listMode: true, ...low })
    const flag = box(true)
    revealCurAfterMove({ revealCur: flag, listMode: false, ...low })
    expect(flag.current).toBe(false)
    expect(s.scrollToUnit).not.toHaveBeenCalled()
    expect(low.scrollToUnit).not.toHaveBeenCalled()
  })

  it('brings up a unit hidden under the header', () => {
    window.innerHeight = 800
    const s = setup(40)
    revealCurAfterMove({ revealCur: box(true), listMode: true, ...s })
    expect(s.scrollToUnit).toHaveBeenCalledTimes(1)
  })
})
