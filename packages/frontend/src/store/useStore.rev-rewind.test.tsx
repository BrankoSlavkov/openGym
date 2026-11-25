import { requiredTestValue } from '../test-required.ts'
import { copyJsonFixture as clone } from './store.test-util.ts'
// @vitest-environment happy-dom

/* The server's data can go back in time: a restored nightly backup, a write lost to a power cut.
   The revision is a counter, so the same number then names a different document. Every write
   carries a write id and its ancestors' (`_wid`, `_wids`, api/server.js), and a device never takes
   a document that does not descend from the one it last synced: it merges and pushes instead, so
   what it had confirmed comes back rather than vanishing here too (QA 2026-10-06). The server below
   answers like api/server.js. */
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(), setRemoteAuth: vi.fn() }))
vi.mock('./useUI.ts', () => ({
  useUI: { getState: () => ({ toast: vi.fn(), stopRest: vi.fn(), abandonWork: vi.fn() }) },
}))

import { api } from '../lib/api.ts'
import { DEF, useStore, type ProfileState } from './useStore.ts'
import type { Workout } from '../lib/domain-types.ts'


const workout = (id: string) => ({ id, d: '2026-10-01', start: 1, entries: [] })
const ids = (xs: Workout[] | undefined) =>
  (xs || []).map((x) => x.id).sort((a: unknown, b: unknown) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
const USER = { id: 'user-1', name: 'One' }
const fresh: import('./useStore.ts').SyncInfo = { held: false, status: 'ok', offline: false, pending: false, auth: false, lastError: null, lastSynced: 0, server: null }
const httpError = (status: string|number, data: unknown) => Object.assign(new Error('HTTP ' + status), { status, data })
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms))

let doc: ProfileState | null = null
let n = 0
const write = (state: ProfileState) => {
  const wids = [...(doc?._wids || []), ...(doc?._wid ? [requiredTestValue(requiredTestValue(doc)._wid)] : [])]
  doc = { ...clone(state), _rev: (doc?._rev || 0) + 1, _wids: wids, _wid: 'w' + ++n }
  return doc
}
beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('gym_owner', USER.id)
  vi.mocked(api).mockReset()
  doc = null
  n = 0
  useStore.setState({ S: clone(DEF), user: null, ready: false, sync: { ...fresh }, config: null })
  vi.mocked(api).mockImplementation(async (path: string, o = {}) => {
    const body = o.body ? JSON.parse(String(o.body)) : null
    if (path === '/api/data/rev') return { rev: doc?._rev || 0, wid: doc?._wid }
    if ((o.method || 'GET') === 'GET') return { state: clone(requiredTestValue(doc)), rev: doc?._rev || 0 }
    if (
      body.baseRev != null &&
      (body.baseRev !== (doc?._rev || 0) || (body.baseWid && doc?._wid && body.baseWid !== requiredTestValue(doc)._wid))
    )
      throw httpError(409, { error: 'conflict', rev: requiredTestValue(doc)._rev, state: clone(requiredTestValue(doc)) })
    write(body.state)
    return { ok: true, rev: requiredTestValue(doc)._rev, wid: requiredTestValue(doc)._wid }
  })
})
const signedIn = (S: ProfileState) => useStore.setState({ S, user: USER, ready: true, sync: { ...fresh } })

describe('the server went back in time', () => {
  it('a workout confirmed at rev 2 is pushed back when the server comes back at rev 1', async () => {
    write({ ...clone(DEF), _ts: 100, workouts: [workout('w1')] })
    const r1 = clone(requiredTestValue(doc))
    write({ ...clone(DEF), _ts: 200, workouts: [workout('w1'), workout('LegDay')] })
    signedIn({ ...clone(requiredTestValue(doc)), _ts: 200 })
    localStorage.setItem('gym_sync', JSON.stringify({ rev: 2, ts: 200, wid: requiredTestValue(doc)._wid }))
    doc = r1 // host reset: the write of rev 2 never reached the disk
    window.dispatchEvent(new Event('online'))
    await tick()
    expect(ids(useStore.getState().S.workouts)).toEqual(['LegDay', 'w1'])
    expect(ids(requiredTestValue(doc).workouts)).toEqual(['LegDay', 'w1'])
  })

  it("the same revision number naming another device's document is pulled and merged, not overwritten", async () => {
    write({ ...clone(DEF), _ts: 100, workouts: [workout('w1')] })
    const r1 = clone(requiredTestValue(doc))
    write({ ...clone(DEF), _ts: 200, workouts: [workout('w1'), workout('LegDay')] })
    signedIn({ ...clone(requiredTestValue(doc)), _ts: 200 })
    localStorage.setItem('gym_sync', JSON.stringify({ rev: 2, ts: 200, wid: requiredTestValue(doc)._wid }))
    doc = r1 // restored backup at rev 1
    write({ ...clone(requiredTestValue(r1)), _ts: 300, workouts: [workout('w1'), workout('B_Push')] }) // device B: rev 2 again
    window.dispatchEvent(new Event('online'))
    await tick()
    expect(ids(requiredTestValue(doc).workouts)).toEqual(['B_Push', 'LegDay', 'w1'])
    expect(ids(useStore.getState().S.workouts)).toEqual(['B_Push', 'LegDay', 'w1'])
  })

  it("an answer that left before this device's own push landed is not taken over the newer copy", async () => {
    write({ ...clone(DEF), _ts: 100, workouts: [workout('w1')] })
    const r1 = clone(requiredTestValue(doc))
    write({ ...clone(DEF), _ts: 200, workouts: [workout('w1'), workout('w2')] }) // this device's push
    signedIn({ ...clone(requiredTestValue(doc)), _ts: 200 })
    localStorage.setItem('gym_sync', JSON.stringify({ rev: 2, ts: 200, wid: requiredTestValue(doc)._wid }))
    const real = vi.mocked(api).getMockImplementation()
    vi.mocked(api).mockImplementation(async (path: string, o = {}) =>
      (o.method || 'GET') === 'GET' && path === '/api/data' ? { state: clone(requiredTestValue(r1)), rev: 1 } : requiredTestValue(real)(path, o),
    )
    await useStore.getState().pullState()
    expect(ids(useStore.getState().S.workouts)).toEqual(['w1', 'w2'])
  })
})
