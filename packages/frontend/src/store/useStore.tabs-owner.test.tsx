import { copyJsonFixture as clone, httpFailure as httpError, profileRequest, type JsonApiOptions, type JsonApiStub, type RecordedRequest } from './store.test-util.ts'
import type { AppState, Routine } from '../lib/domain-types.ts'
import type { StoreUser } from './useStore.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom

/* A second tab of the same browser while the owner of the copy changes in the first (QA round 2,
   2026-10-06). The sign-out wrote its wiped copy while the owner key still named the account, so
   the idle tab joined its whole copy of the account into it: the next guest saw it, and the next
   profile created there uploaded it. A device-link sign-in to another account did the same. And a
   guest tab left open put its workout, routine and default settings into the account after "Keep
   profile as is". Each "tab" is a fresh import of the store sharing one localStorage; the browser's
   storage events are replayed in the order the writes happened, as the browser delivers them. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { ProfileState } from './useStore.ts'

const h = vi.hoisted(() => ({ api: null as JsonApiStub | null, toasts: [] as string[] }))
vi.mock('../lib/api.ts', () => ({ api: (...a: Parameters<NonNullable<typeof h.api>>) => requiredTestValue(h.api)(...a), setRemoteAuth: () => {} }))
vi.mock('./useUI.ts', () => ({
  useUI: { getState: () => ({ toast: (m: string) => h.toasts.push(m), stopRest: () => {}, abandonWork: () => {} }) },
}))

const w = (id: string, d = '2026-09-01') => ({ id, d, start: 1, end: 2, entries: [] })
const routine = (id: string): Routine => ({ id, name: id, ex: [] })
const ids = (st: Pick<AppState, 'workouts'> | null | undefined) =>
  (st?.workouts || []).map((x) => x.id).sort((a: unknown, b: unknown) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
const saved = (): ProfileState => JSON.parse(localStorage.getItem('gym_state_v1') || 'null')

let DEF: typeof import('./useStore.ts').DEF
let OWNER = 'o0'

/* The browser's storage events, per tab. Each tab's 'storage' listeners are kept apart (openTab),
   and every write is told to every other tab at once, while the writer goes on: the other tab sees
   storage as it is at that write, which is when the browser's event reaches a quick tab. A tab in
   the middle of its own action (act) or handler hears of writes once it is done. */
type Store = typeof import('./useStore.ts').useStore
interface Tab { store: Store | null; ls: ((event: StorageEvent) => void)[]; inbox: StorageEventInit[]; busy: number }
let tabs: Tab[] = []
let writer: Tab | null = null
// oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
const realSet = Storage.prototype.setItem
// oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
const realRemove = Storage.prototype.removeItem
const pump = () => {
  for (let again = true; again;) {
    again = false
    for (const t of tabs) {
      if (t.busy || !t.inbox.length) continue
      const ev = t.inbox.shift()
      const prev = writer
      writer = t
      t.busy++
      try {
        for (const l of t.ls) l(new StorageEvent('storage', ev))
      } finally {
        t.busy--
        writer = prev
      }
      again = true
    }
  }
}
const emit = (key: string, newValue: string|null) => {
  for (const t of tabs) if (t !== writer) t.inbox.push({ key, newValue })
  pump()
}
beforeEach(() => {
  Storage.prototype.setItem = function (k, v) {
    realSet.call(this, k, v)
    emit(k, String(v))
  }
  Storage.prototype.removeItem = function (k) {
    realRemove.call(this, k)
    emit(k, null)
  }
})
afterEach(() => {
  Storage.prototype.setItem = realSet
  Storage.prototype.removeItem = realRemove
})
// `fn` run as tab `t`: its writes are the ones the others hear of.
async function act<T>(t: Store, fn: () => T | Promise<T>): Promise<T> {
  const tab = requiredTestValue(tabs.find((x) => x.store === t))
  requiredTestValue(tab).busy++
  writer = tab
  try {
    return await fn()
  } finally {
    requiredTestValue(tab).busy--
    writer = null
    pump()
  }
}

async function openTab(user: StoreUser | null) {
  vi.resetModules()
  const tab: Tab = { store: null, ls: [], inbox: [], busy: 0 }
  const add: EventTarget['addEventListener'] = window.addEventListener
  window.addEventListener = function (this: Window, type: string, l: EventListenerOrEventListenerObject | null, o?: boolean | AddEventListenerOptions) {
    if (type === 'storage' && l) tab.ls.push((event) => typeof l === 'function' ? l(event) : l.handleEvent(event))
    else add.call(this, type, l, o)
  }
  try {
    const m = await import('./useStore.ts')
    DEF = m.DEF
    tab.store = m.useStore
  } finally {
    window.addEventListener = add
  }
  tabs.push(tab)
  requiredTestValue(tab.store).setState({ user: user ?? null, ready: true })
  return requiredTestValue(tab.store)
}

function server(doc: AppState | null) {
  const s = { doc: doc ? clone(doc) : null }
  h.api = async (path: string, opts: JsonApiOptions = {}) => {
    const method = opts.method || 'GET'
    const body = profileRequest(opts)
    if (method === 'GET' && path === '/api/data/rev') return { rev: s.doc?._rev || 0 }
    if (method === 'GET' && path === '/api/data') return { state: s.doc ? clone(s.doc) : null, rev: s.doc?._rev || 0 }
    if (method === 'PUT' && path === '/api/data') {
      const request = requiredTestValue(body)
      const state = requiredTestValue(request.state)
      const curRev = s.doc?._rev || 0
      if (request.baseRev != null && request.baseRev !== curRev)
        throw httpError(409, { error: 'conflict', rev: curRev, state: clone(s.doc) })
      delete state.active
      state._rev = curRev + 1
      s.doc = state
      return { ok: true, rev: state._rev }
    }
    if (method === 'POST' && path.startsWith('/api/logout')) return { ok: true }
    throw new Error('unexpected ' + method + ' ' + path)
  }
  return s
}
const account = (): ProfileState => ({
  ...clone(DEF),
  _ts: 100,
  restSec: 120,
  accent: 'sky',
  workouts: [w('x1'), w('x2', '2026-09-02'), w('x3', '2026-09-03')],
  routines: [routine('xr')],
  bodyweight: [{ d: '2026-09-01', w: 80, t: 1 }],
})
const savedCopy = (doc: AppState, rev: number) => {
  const S = clone(doc)
  delete S._rev
  localStorage.setItem('gym_state_v1', JSON.stringify(S))
  localStorage.setItem('gym_sync', JSON.stringify({ rev, ts: S._ts }))
}

beforeEach(async () => {
  localStorage.clear()
  OWNER = 'o' + (Number(OWNER.slice(1)) + 1)
  DEF = (await import('./useStore.ts')).DEF
})
afterEach(() => {
  for (const t of tabs) requiredTestValue(t.store).setState({ user: null, ready: false })
  tabs = []
  localStorage.clear()
})

describe('a second tab while the first one changes owner', () => {
  it('sign-out with a second tab open leaves nothing of the account in the browser', async () => {
    DEF = (await import('./useStore.ts')).DEF
    const srv = server({ ...account(), _rev: 1 })
    localStorage.setItem('gym_owner', OWNER)
    savedCopy(requiredTestValue(srv.doc), 1)
    const A = await openTab({ id: OWNER, name: 'Xavi' })
    const B = await openTab({ id: OWNER, name: 'Xavi' })
    expect(ids(requiredTestValue(B).getState().S)).toEqual(['x1', 'x2', 'x3'])

    const r = await act(A, () => requiredTestValue(A).getState().signOut())
    expect(r.owed).toBe(false)

    expect(ids(saved())).toEqual([])
    expect(saved().routines).toEqual([])
    expect(saved().bodyweight).toEqual([])
    expect(ids(requiredTestValue(B).getState().S)).toEqual([])
    expect(requiredTestValue(B).getState().user).toBeNull()
    // The next guest here, in either tab or a new one, starts empty.
    const G = await openTab(null)
    expect(ids(requiredTestValue(G).getState().S)).toEqual([])
    await act(B, () =>
      requiredTestValue(B).getState().update((s: { restSec: number }) => {
        s.restSec = 45
      }),
    )
    expect(ids(saved())).toEqual([])
    expect(saved().routines).toEqual([])
  })

  it('a device-link sign-in to another account with a second tab open copies nothing of the old account', async () => {
    DEF = (await import('./useStore.ts')).DEF
    const srv = server({ ...account(), _rev: 1 })
    localStorage.setItem('gym_owner', OWNER)
    savedCopy(requiredTestValue(srv.doc), 1)
    const A = await openTab({ id: OWNER, name: 'Xavi' })
    const B = await openTab({ id: OWNER, name: 'Xavi' })
    const yan = { ...clone(DEF), _ts: 50, workouts: [w('yW1', '2026-09-05')], _rev: 4 }
    srv.doc = yan // the server now answers as Yan's account

    await act(A, () => requiredTestValue(A).getState().setUser({ id: 'Y-' + OWNER, name: 'Yan' }, { adopt: true }))
    // The question counts nothing of Xavi's as this device's own work.
    const pre = JSON.parse(requiredTestValue(localStorage.getItem('gym_adopt'))).pre
    expect(pre.workouts || []).toEqual([])
    expect(pre.routines || []).toEqual([])
    expect(ids(saved())).toEqual([])
    expect(ids(requiredTestValue(B).getState().S)).toEqual([])

    await act(A, () => requiredTestValue(A).getState().adoptProfile(async () => false)) // "Keep profile as is"
    expect(ids(srv.doc)).toEqual(['yW1'])
    expect(requiredTestValue(srv.doc).routines || []).toEqual([])
    expect(ids(saved())).toEqual(['yW1'])
    await act(B, () =>
      requiredTestValue(B).getState().update((s) => {
        s.bodyweight = [...(s.bodyweight || []), { d: '2026-09-06', w: 70, t: Date.now() }]
      }),
    )
    await act(A, () => requiredTestValue(A).getState().pushState())
    expect(ids(srv.doc)).toEqual(['yW1'])
    expect(requiredTestValue(srv.doc).routines || []).toEqual([])
    expect((requiredTestValue(srv.doc).bodyweight || []).some((e: { w: number }) => e.w === 80)).toBe(false)
  })

  it('a guest tab left open after "Keep profile as is" puts none of the guest copy into the account', async () => {
    DEF = (await import('./useStore.ts')).DEF
    const srv = server({ ...account(), _rev: 3 })
    localStorage.setItem(
      'gym_state_v1',
      JSON.stringify({
        ...clone(DEF),
        _ts: Date.now(),
        restSec: 90,
        accent: 'lime',
        workouts: [w('gW1', '2026-09-04')],
        routines: [routine('Guest Routine')],
      }),
    )
    const A = await openTab(null)
    const B = await openTab(null)

    await act(A, () => requiredTestValue(A).getState().setUser({ id: OWNER, name: 'Xavi' }, { adopt: true }))
    // B, a guest until now, holds nothing while the question is open and writes nothing.
    expect(ids(requiredTestValue(B).getState().S)).toEqual([])
    await act(B, () =>
      requiredTestValue(B).getState().update((s) => {
        s.bodyweight = [{ d: '2026-09-06', w: 60, t: Date.now() }]
      }),
    )
    expect(ids(saved())).toEqual(['gW1']) // still the guest copy the question is about

    await act(A, () => requiredTestValue(A).getState().adoptProfile(async () => false)) // "Keep profile as is"
    expect(ids(srv.doc)).toEqual(['x1', 'x2', 'x3'])
    // B now holds the account's copy as it is, and its next change joins the account normally.
    expect(ids(requiredTestValue(B).getState().S)).toEqual(['x1', 'x2', 'x3'])
    expect(requiredTestValue(B).getState().S.restSec).toBe(120)
    await act(B, () =>
      requiredTestValue(B).getState().update((s) => {
        s.bodyweight = [...(s.bodyweight || []), { d: '2026-09-07', w: 81, t: Date.now() }]
      }),
    )
    requiredTestValue(A).setState({ ready: true })
    await act(A, () => requiredTestValue(A).getState().pushState())
    expect(ids(srv.doc)).toEqual(['x1', 'x2', 'x3'])
    expect((requiredTestValue(srv.doc).routines || []).map((r: import("../lib/domain-types.ts").Routine) => r.id)).toEqual(['xr'])
    expect(requiredTestValue(srv.doc).restSec).toBe(120)
    expect(requiredTestValue(srv.doc).accent).toBe('sky')
    expect(
      (requiredTestValue(srv.doc).bodyweight || []).map((e) => e.w).sort((a: unknown, b: unknown) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
    ).toEqual([80, 81])
    // The weigh-in B logged in the moment it held no copy is kept aside, not lost.
    const stash: Record<string, import('./useStore.ts').StashEntry> = JSON.parse(localStorage.getItem('gym_stash') || '{}')
    expect(Object.values(stash).some((e) => (e.state.bodyweight || []).some((b: { w: number }) => b.w === 60))).toBe(true)
  })
})

// RC review 2026-10-07: a guest tab left open while the other tab created a profile went blank
// until that tab saved something, and one mid-workout jumped to the sign-in screen with its
// workout gone from view (it had gone into the account) and nothing said.
describe('a guest tab while the other tab signs in or creates a profile', () => {
  const running = () => ({
    id: 'act1',
    start: Date.now() - 600000,
    entries: [{ id: 'bench', sets: [{ w: 60, r: 5, done: true }] }],
  })
  const guestCopy = (active: { id: string; start: number; entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[] }) => ({ ...clone(DEF), _ts: Date.now(), workouts: [w('gW1', '2026-09-04')], active })
  // The tab shows the workout (HashRouter). RC verify 2026-10-07: the toast also came up in a tab
  // on another screen that never showed it, and told the workout tab to go elsewhere.
  beforeEach(() => {
    location.hash = '#/workout'
  })
  afterEach(() => {
    location.hash = ''
  })

  it('a profile created in the other tab shows in the guest tab at once, and the workout with it', async () => {
    DEF = (await import('./useStore.ts')).DEF
    const srv = server(null)
    localStorage.setItem('gym_state_v1', JSON.stringify(guestCopy(running())))
    localStorage.setItem('gym_guest', '1')
    const A = await openTab(null)
    const B = await openTab(null)
    expect(requiredTestValue(B).getState().S.active?.id).toBe('act1')
    h.toasts = []
    // Register (views/Login.jsx): setUser without a question, then the push of this copy.
    await act(A, () => requiredTestValue(A).getState().setUser({ id: OWNER, name: 'Nova' }))
    expect(ids(requiredTestValue(B).getState().S)).toEqual(['gW1']) // not blank
    expect(requiredTestValue(B).getState().S.active?.id).toBe('act1')
    await new Promise((r) => setTimeout(r, 0)) // the toast comes through a lazy import
    expect(h.toasts).toContain('Signed in from another tab. Your workout came along, keep going here.')
    await act(A, () => requiredTestValue(A).getState().pushState())
    expect(ids(srv.doc)).toEqual(['gW1'])
    // B follows the sign-in once the copy is the account's and in step with the server.
    expect(requiredTestValue(B).getState().user?.id).toBe(OWNER)
    expect(requiredTestValue(B).getState().S.active?.id).toBe('act1')
  })

  it('a sign-in to an existing account: the guest tab gets the account, the running workout included, once it is answered', async () => {
    DEF = (await import('./useStore.ts')).DEF
    const srv = server({ ...account(), _rev: 3 })
    localStorage.setItem('gym_state_v1', JSON.stringify(guestCopy(running())))
    localStorage.setItem('gym_guest', '1')
    const A = await openTab(null)
    const B = await openTab(null)
    h.toasts = []
    await act(A, () => requiredTestValue(A).getState().setUser({ id: OWNER, name: 'Xavi' }, { adopt: true }))
    await new Promise((r) => setTimeout(r, 0)) // the toast comes through a lazy import
    expect(h.toasts).toContain('Signed in from another tab. Your workout came along, keep going here.')
    expect(requiredTestValue(B).getState().user).toBe(null) // nothing taken while the question is open
    await act(A, () => requiredTestValue(A).getState().adoptProfile(async () => false)) // "Keep profile as is"
    expect(ids(srv.doc)).toEqual(['x1', 'x2', 'x3'])
    expect(requiredTestValue(A).getState().S.active?.id).toBe('act1')
    expect(ids(requiredTestValue(B).getState().S)).toEqual(['x1', 'x2', 'x3'])
    expect(requiredTestValue(B).getState().S.active?.id).toBe('act1')
    expect(requiredTestValue(B).getState().user?.id).toBe(OWNER)
  })

  it('a guest tab on another screen is not told about a workout it does not show', async () => {
    DEF = (await import('./useStore.ts')).DEF
    server(null)
    localStorage.setItem('gym_state_v1', JSON.stringify(guestCopy(running())))
    localStorage.setItem('gym_guest', '1')
    location.hash = '#/stats'
    const A = await openTab(null)
    const B = await openTab(null)
    h.toasts = []
    await act(A, () => requiredTestValue(A).getState().setUser({ id: OWNER, name: 'Nova' }))
    await new Promise((r) => setTimeout(r, 0))
    expect(h.toasts.some((m) => /another tab/.test(m))).toBe(false)
    expect(requiredTestValue(B).getState().S.active?.id).toBe('act1')
  })

  it('a new profile with nothing in it: the other tab takes it without waiting for a save', async () => {
    DEF = (await import('./useStore.ts')).DEF
    server(null)
    localStorage.setItem('gym_state_v1', JSON.stringify({ ...clone(DEF), _ts: Date.now(), restSec: 75 }))
    const A = await openTab(null)
    const B = await openTab(null)
    await act(A, () => requiredTestValue(A).getState().setUser({ id: OWNER, name: 'Empty' }, { adopt: true }))
    await act(A, () => requiredTestValue(A).getState().adoptProfile(async () => true))
    expect(requiredTestValue(B).getState().S.restSec).toBe(75)
    expect(localStorage.getItem('gym_state_owner')).toBe(OWNER)
  })
})
