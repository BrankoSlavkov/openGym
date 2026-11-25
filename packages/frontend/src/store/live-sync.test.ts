// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { create } from './create-store.ts'
import type { AppState, Workout } from '../lib/domain-types.ts'
import type { LiveCopy } from '../lib/live-session.ts'
import { DEF, useStore, type StoreState } from './useStore.ts'

// One server for both devices, with the newest-stamp-wins rule of api/live-session.js.
const server: { doc: LiveCopy } = { doc: { active: null, unit: 'kg', at: 0 } }
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(async (path, opts) => {
    if (path !== '/api/live') throw Object.assign(new Error('nope'), { status: 404 })
    if (!opts || !opts.method) return JSON.parse(JSON.stringify(server.doc))
    const body = JSON.parse(String(opts.body))
    if (body.at <= (server.doc.at || 0)) {
      const e = Object.assign(new Error('conflict'), { status: 409, data: JSON.parse(JSON.stringify(server.doc)) })
      throw e
    }
    server.doc = { active: body.active, unit: body.unit, at: body.at }
    return { at: body.at }
  }),
}))

const { startLiveSync } = await import('./live-sync.ts')

const device = (S: AppState = {}) => {
  const store = create<StoreState>((set, get) => ({
    ...useStore.getState(),
    user: { id: 'u1' },
    ready: true,
    tourSandbox: false,
    S: { ...DEF, active: null, ...S },
    update(this: void, fn) {
      const next = JSON.parse(JSON.stringify(get().S))
      fn(next)
      set({ S: next })
    },
  }))
  startLiveSync(store)
  return store
}
const W: Workout = { id: 'w1', name: 'Push', start: 1000, entries: [{ id: 'bench', sets: [{ w: 60, r: 5, done: false }] }] }

describe('live-sync', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    server.doc = { active: null, unit: 'kg', at: 0 }
  })
  afterEach(() => vi.useRealTimers())

  it('converts a session pushed in kg for a profile shown in lb', async () => {
    server.doc = { active: { ...W, entries: [{ id: 'bench', sets: [{ w: 100, r: 5 }] }] }, unit: 'kg', at: 5 }
    const laptop = device({ unit: 'lb' })
    await vi.advanceTimersByTimeAsync(50)
    expect(laptop.getState().S.active!.entries![0].sets![0].w).not.toBe(100)
  })
})
