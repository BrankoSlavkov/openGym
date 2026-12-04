/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The router seam: @solidjs/router with the app's hash history, published to the location store
// the React views read. What the app relies on from the router it had before.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createAppRouter } from './app-routes.ts'
import { appHashHistory } from './app-history.ts'
import { createBridgeStore } from './location-store.ts'
import { RouterBridge } from './RouterBridge.solid.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot
let store: ReturnType<typeof createBridgeStore>
const hashChange = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  window.history.replaceState(null, '', '#/home')
  const host = document.createElement('div')
  document.body.appendChild(host)
  store = createBridgeStore({ pathname: '/', search: '', hash: '', state: null, key: 'default' })
  const Router = createAppRouter(appHashHistory())
  root = mountRoot(host)
  interact(() => root.render(() => <Router>{() => <RouterBridge store={store} />}</Router>))
})
afterEach(() => {
  interact(() => root.unmount())
  document.body.innerHTML = ''
})

describe('the router bridge', () => {
  it('publishes the first location as a POP', () => {
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/home' }, navType: 'POP' })
  })

  it('says how each navigation came about, and carries state', () => {
    interact(() => store.navigate('/plan'))
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/plan' }, navType: 'PUSH' })
    expect(window.location.hash).toBe('#/plan')
    interact(() => store.navigate('/stats?section=body', { replace: true, state: { from: '/plan' } }))
    expect(store.getSnapshot()).toMatchObject({
      location: { pathname: '/stats', search: '?section=body', state: { from: '/plan' } },
      navType: 'REPLACE',
    })
  })

  it('numbers entries: the first page is 0, a push is one more, a replace keeps it', () => {
    expect(window.history.state.__TSR_index).toBe(0)
    interact(() => store.navigate('/plan'))
    expect(window.history.state.__TSR_index).toBe(1)
    interact(() => store.navigate('/stats', { replace: true }))
    expect(window.history.state.__TSR_index).toBe(1)
    expect(typeof window.history.state.__TSR_key).toBe('string')
  })

  it('goes back as a POP, with the entry it lands on', async () => {
    interact(() => store.navigate('/plan', { state: { a: 1 } }))
    interact(() => store.navigate('/stats'))
    await interactAsync(async () => {
      store.navigate(-1)
      await hashChange()
    })
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/plan', state: { a: 1 } }, navType: 'POP' })
  })

  it('does not move for a raw history call (a sheet pushing its own entry)', () => {
    interact(() => store.navigate('/stats'))
    const before = store.getSnapshot()
    window.history.pushState({ ...window.history.state, openGymSheet: true, __TSR_index: 2 }, '')
    expect(store.getSnapshot()).toBe(before)
    // ...and the next page is numbered one past the sheet's entry.
    interact(() => store.navigate('/settings'))
    expect(window.history.state.__TSR_index).toBe(3)
  })
})
