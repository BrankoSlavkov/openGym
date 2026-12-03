// @vitest-environment happy-dom
// entryRefs: block and row elements by entry object, so two rows of the same exercise stay apart;
// pruneEntryRefs drops what the screen no longer shows.
import { describe, expect, it } from 'vite-plus/test'
import { entryRefs, pruneEntryRefs } from './entry-refs.ts'
import { entry } from './workout-hooks.test-util.ts'

const el = () => document.createElement('div')

describe('entryRefs', () => {
  it('keeps two entries of the same exercise apart and drops a block with its rows', () => {
    const r = entryRefs()
    const a = entry('squat', [false, false])
    const b = entry('squat', [false])
    const [ea, eb, row0, row1] = [el(), el(), el(), el()]
    r.bindExRef(a, ea)
    r.bindExRef(b, eb)
    r.bindSetRef(a, 0, row0)
    r.bindSetRef(a, 1, row1)
    expect(r.exRefs.current.get(a)).toBe(ea)
    expect(r.exRefs.current.get(b)).toBe(eb)
    expect(r.setRefs.current.get(a)?.get(1)).toBe(row1)
    r.bindExRef(a, null)
    expect(r.exRefs.current.has(a)).toBe(false)
    expect(r.setRefs.current.has(a)).toBe(false)
  })

  it('forgets an entry once its last row goes, and ignores a missing entry', () => {
    const r = entryRefs()
    const a = entry('row', [false])
    r.bindSetRef(a, 0, el())
    r.bindSetRef(a, 0, null)
    expect(r.setRefs.current.has(a)).toBe(false)
    r.bindExRef(undefined, el())
    r.bindSetRef(undefined, 0, el())
    expect(r.exRefs.current.size + r.setRefs.current.size).toBe(0)
  })

  it('prunes entries no longer in the session', () => {
    const r = entryRefs()
    const a = entry('a', [false])
    const b = entry('b', [false])
    r.bindExRef(a, el())
    r.bindExRef(b, el())
    r.bindSetRef(a, 0, el())
    r.bindSetRef(b, 0, el())
    pruneEntryRefs([b], r.exRefs, r.setRefs)
    expect([...r.exRefs.current.keys()]).toEqual([b])
    expect([...r.setRefs.current.keys()]).toEqual([b])
  })
})
