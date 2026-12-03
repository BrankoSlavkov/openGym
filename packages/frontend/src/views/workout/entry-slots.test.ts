import { describe, expect, it } from 'vite-plus/test'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { entrySlots } from './entry-slots.ts'

const refs = () => ({
  exRefs: { current: new Map<ActiveEntry, HTMLElement>() },
  setRefs: { current: new Map<ActiveEntry, Map<number, HTMLElement>>() },
})
const entry = (id: string): ActiveEntry => ({ id, sets: [] })
const el = () => ({}) as HTMLElement

describe('entrySlots', () => {
  it('keys a member by its entry, and again by a new entry object after sync', () => {
    const r = refs()
    const slots = entrySlots(r)
    let entries = [entry('a')]
    const m = slots.member(0, () => entries[0])
    const box = el()
    const row = el()
    m.bindEx(box)
    m.bindRow(0, row)
    expect(r.exRefs.current.get(entries[0]!)).toBe(box)
    expect(r.setRefs.current.get(entries[0]!)?.get(0)).toBe(row)
    entries = [{ ...entries[0]!, sets: [{ done: true }] }]
    slots.sync(entries)
    expect(r.exRefs.current.get(entries[0]!)).toBe(box)
    expect(r.setRefs.current.get(entries[0]!)?.get(0)).toBe(row)
  })

  it('the newest member at an index wins, and the old one going lets go only of itself', () => {
    const r = refs()
    const slots = entrySlots(r)
    const entries = [entry('a')]
    const old = slots.member(0, () => entries[0])
    old.bindEx(el())
    const now = slots.member(0, () => entries[0])
    const box = el()
    now.bindEx(box)
    old.bindRow(0, el())
    old.release()
    expect(r.exRefs.current.get(entries[0]!)).toBe(box)
    expect(r.setRefs.current.get(entries[0]!)?.size).toBe(0)
    now.release()
    expect(r.exRefs.current.size).toBe(0)
    expect(r.setRefs.current.size).toBe(0)
  })

  it('a row going drops out of its map', () => {
    const r = refs()
    const slots = entrySlots(r)
    const entries = [entry('a')]
    const m = slots.member(0, () => entries[0])
    m.bindRow(1, el())
    m.bindRow(1, null)
    expect(r.setRefs.current.get(entries[0]!)?.has(1)).toBe(false)
  })
})
