// @vitest-environment happy-dom
// createEntryRefs: Solid never unbinds a ref, so entries gone from the session are dropped when the
// entries change.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { createEntryRefs } from './createEntryRefs.solid.ts'
import type { EntryRefs } from './entry-refs.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { entry } from './workout-hooks.test-util.ts'

let unmount = () => {}
afterEach(() => unmount())

describe('createEntryRefs', () => {
  it('drops the refs of removed entries', () => {
    const a = entry('a', [false])
    const b = entry('b', [false])
    const [entries, setEntries] = createSignal<ActiveEntry[]>([a, b])
    let refs!: EntryRefs
    unmount = mountPrimitive(() => {
      refs = createEntryRefs(entries)
    })
    refs.bindExRef(a, document.createElement('div'))
    refs.bindExRef(b, document.createElement('div'))
    refs.bindSetRef(a, 0, document.createElement('div'))
    setEntries([b])
    flush()
    expect([...refs.exRefs.current.keys()]).toEqual([b])
    expect(refs.setRefs.current.size).toBe(0)
  })
})
