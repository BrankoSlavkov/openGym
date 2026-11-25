import { describe, expect, it } from 'vite-plus/test'
import { moved, reorderStride, reorderTarget, rowShift } from './list-reorder-core.ts'

// Rows 40 px tall, 10 px apart: tops at 0, 50, 100, 150.
const rect = (top: number, height = 40) => ({ top, height }) as DOMRect
const rows = [rect(0), rect(50), rect(100), rect(150)]

describe('reorderStride', () => {
  it('is the distance from one row to the next, gap included', () => {
    expect(reorderStride(rows)).toBe(50)
    expect(reorderStride([rect(0)])).toBe(40) // a lone row: its own height
    expect(reorderStride([rect(0), rect(0)])).toBe(40) // rows on top of each other
    expect(reorderStride([])).toBe(0)
  })
})

describe('reorderTarget', () => {
  it('counts the other rows whose middle the held row has passed', () => {
    expect(reorderTarget(rows, 0, 0)).toBe(0)
    expect(reorderTarget(rows, 0, 40)).toBe(0) // its middle at 60, row 1's at 70
    expect(reorderTarget(rows, 0, 60)).toBe(1)
    expect(reorderTarget(rows, 0, 500)).toBe(3)
    expect(reorderTarget(rows, 3, -200)).toBe(0)
    expect(reorderTarget(rows, 2, -60)).toBe(1)
    expect(reorderTarget(rows, 9, 0)).toBe(9) // no such row: stays
  })
})

describe('rowShift', () => {
  it('moves the held row with the pointer and slides the passed rows one place back', () => {
    const down = { from: 0, to: 2, dy: 110, stride: 50 }
    expect(rowShift(null, 0)).toBeUndefined()
    expect(rowShift(down, 0)).toEqual({ y: 110, held: true })
    expect(rowShift(down, 1)).toEqual({ y: -50, held: false })
    expect(rowShift(down, 2)).toEqual({ y: -50, held: false })
    expect(rowShift(down, 3)).toEqual({ y: 0, held: false })
    const up = { from: 3, to: 1, dy: -110, stride: 50 }
    expect(rowShift(up, 0)).toEqual({ y: 0, held: false })
    expect(rowShift(up, 1)).toEqual({ y: 50, held: false })
    expect(rowShift(up, 2)).toEqual({ y: 50, held: false })
  })
})

describe('moved', () => {
  it('applies a move as splice out, splice in, on a copy', () => {
    const list = ['a', 'b', 'c', 'd']
    expect(moved(list, 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moved(list, 3, 0)).toEqual(['d', 'a', 'b', 'c'])
    expect(list).toEqual(['a', 'b', 'c', 'd'])
  })
})
