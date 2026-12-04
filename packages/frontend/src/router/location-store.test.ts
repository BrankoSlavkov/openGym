// @vitest-environment happy-dom
// The router's plain parts: the memory location store tests use, adopting an entry an earlier router
// left, and the route table. The Solid side (the router and the bridge that publishes into the store)
// is covered by RouterBridge.solid.test.tsx.
import { describe, expect, it } from 'vite-plus/test'
import { matchPath } from './app-routes.ts'
import { adoptEntry } from './app-history.ts'
import { createMemoryLocationStore } from './location-store.ts'

describe('the memory location store (tests)', () => {
  it('says how each navigation came about: PUSH, REPLACE, and POP for back', () => {
    const store = createMemoryLocationStore(['/home'])
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/home' }, navType: 'POP' })
    store.navigate('/plan')
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/plan' }, navType: 'PUSH' })
    store.navigate('/stats?section=body', { replace: true, state: { from: '/plan' } })
    expect(store.getSnapshot()).toMatchObject({
      location: { pathname: '/stats', search: '?section=body', state: { from: '/plan' } },
      navType: 'REPLACE',
    })
    store.navigate(-1)
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/home' }, navType: 'POP' })
  })
})

describe('an entry left by an earlier router (a tab open across the update)', () => {
  it("keeps react-router's number under the name the app reads", () => {
    window.history.replaceState({ usr: null, key: 'abc', idx: 4 }, '', '#/stats')
    adoptEntry()
    expect(window.history.state).toMatchObject({ idx: 4, __TSR_index: 4, key: 'abc', __TSR_key: 'abc' })
  })

  it('leaves a numbered entry alone, and numbers a fresh one 0', () => {
    window.history.replaceState({ __TSR_index: 1, key: 'k', __TSR_key: 'k' }, '', '#/stats')
    adoptEntry()
    expect(window.history.state).toEqual({ __TSR_index: 1, key: 'k', __TSR_key: 'k' })
    window.history.replaceState(null, '', '#/stats')
    adoptEntry()
    expect(window.history.state).toMatchObject({ __TSR_index: 0 })
  })
})

describe('the route table', () => {
  it('names the screen, its gate and its params', () => {
    expect(matchPath('/plan/r/abc')).toMatchObject({ view: 'RoutineEdit', params: { id: 'abc' } })
    expect(matchPath('/settings/workout')).toMatchObject({ view: 'Settings', params: { page: 'workout' } })
    expect(matchPath('/community')).toMatchObject({ view: 'Community', gate: 'community' })
    expect(matchPath('/admin')).toMatchObject({ view: 'Admin', gate: 'admin' })
    expect(matchPath('/coach/proposal')).toMatchObject({ gate: 'coach', redirect: '/coach' })
  })

  it('matches nothing for an unknown address (the shell sends it Home)', () => {
    expect(matchPath('/nope')).toBeNull()
    expect(matchPath('/')).toBeNull()
  })
})
