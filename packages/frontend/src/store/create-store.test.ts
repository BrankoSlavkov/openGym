// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vite-plus/test'
import { createEffect, createMemo, createRoot, flush } from 'solid-js'
import { create, createStore, selectFrom } from './create-store.ts'

interface Counter {
  n: number
  nested: { a: number }
  inc: () => void
}

const makeCounter = () =>
  createStore<Counter>((set, get) => ({ n: 0, nested: { a: 1 }, inc: () => set({ n: get().n + 1 }) }))

describe('createStore (the zustand contract)', () => {
  it('merges one level and keeps actions', () => {
    const s = makeCounter()
    s.getState().inc()
    expect(s.getState().n).toBe(1)
    expect(typeof s.getState().inc).toBe('function')
    s.setState((st) => ({ nested: { a: st.nested.a + 1 } }))
    expect(s.getState()).toMatchObject({ n: 1, nested: { a: 2 } })
  })

  it('replaces with replace=true and remembers the initial state', () => {
    const s = makeCounter()
    const first = s.getState()
    s.setState({ ...first, n: 5 }, true)
    expect(s.getState().n).toBe(5)
    expect(s.getInitialState()).toBe(first)
  })

  it('tells listeners the state and the one before, and not when nothing changed', () => {
    const s = makeCounter()
    const listener = vi.fn()
    const stop = s.subscribe(listener)
    const before = s.getState()
    s.getState().inc()
    expect(listener).toHaveBeenCalledWith(s.getState(), before)
    s.setState((st) => st)
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
    s.getState().inc()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('gives a new object on each change, so references compare as before', () => {
    const s = makeCounter()
    const a = s.getState()
    s.setState({ n: 1 })
    expect(s.getState()).not.toBe(a)
    expect(s.getState().nested).toBe(a.nested)
  })
})

describe('select (the Solid read)', () => {
  it('updates its accessor only when the slice changes', () => {
    const store = create<Counter>()((set, get) => ({ n: 0, nested: { a: 1 }, inc: () => set({ n: get().n + 1 }) }))
    const seen: number[] = []
    const dispose = createRoot((dispose) => {
      const a = store.select((s) => s.nested.a)
      const n = store.select((s) => s.n)
      seen.push(a())
      return () => {
        seen.push(n())
        dispose()
      }
    })
    store.getState().inc()
    flush()
    dispose()
    expect(seen).toEqual([1, 1])
  })

  it('does not re-run readers of an unchanged slice', () => {
    const store = create<Counter>()((set, get) => ({ n: 0, nested: { a: 1 }, inc: () => set({ n: get().n + 1 }) }))
    let runsA = 0
    let runsN = 0
    const dispose = createRoot((dispose) => {
      const a = store.select((s) => s.nested.a)
      const n = store.select((s) => s.n)
      const ma = createMemo(() => (runsA++, a()))
      const mn = createMemo(() => (runsN++, n()))
      createEffect(
        () => [ma(), mn()],
        () => {},
      )
      return dispose
    })
    flush()
    store.getState().inc()
    flush()
    store.getState().inc()
    flush()
    dispose()
    expect(runsA).toBe(1)
    expect(runsN).toBe(3)
  })

  it('stops listening when its owner is disposed', () => {
    const api = makeCounter()
    const stopped = vi.fn()
    const subscribe = api.subscribe
    api.subscribe = (listener) => {
      const stop = subscribe(listener)
      return () => {
        stopped()
        return stop()
      }
    }
    createRoot((dispose) => {
      selectFrom(api, (s) => s.n)
      dispose()
    })
    expect(stopped).toHaveBeenCalledTimes(1)
  })
})
