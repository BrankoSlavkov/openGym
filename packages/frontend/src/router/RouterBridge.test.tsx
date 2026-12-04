// @vitest-environment happy-dom
// The router bridge publishes hash history to the app's location store.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createAppRouter } from './app-routes.ts'
import { appHashHistory } from './app-history.ts'
import { createBridgeStore, setAppLocationStore } from './location-store.ts'
import { RouterBridge } from './RouterBridge.tsx'
import { Page, RoutePage } from '../shell/Page.tsx'
import { setNav } from '../lib/nav.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../shell/views.ts', () => ({
  VIEWS: {
    ProgrammeEdit: (props: { params: Record<string, string> }) => <output>{props.params.id}</output>,
  },
}))

let host: HTMLDivElement
let root: TestRoot
let store: ReturnType<typeof createBridgeStore>
const historyTurn = () => new Promise((r) => setTimeout(r, 0))
const mount = (page?: () => ReturnType<typeof Page>) => {
  const Router = createAppRouter(appHashHistory())
  interact(() =>
    root.render(() => (
      <Router>
        {() => (
          <>
            <RouterBridge store={store} />
            {page?.()}
          </>
        )}
      </Router>
    )),
  )
}

beforeEach(() => {
  window.history.replaceState(null, '', '#/home')
  host = document.createElement('div')
  document.body.appendChild(host)
  store = createBridgeStore({ pathname: '/', search: '', hash: '', state: null, key: 'default' })
  setAppLocationStore(store)
  setNav(store.navigate)
  root = mountRoot(host)
  mount()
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
      await historyTurn()
    })
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/plan', state: { a: 1 } }, navType: 'POP' })
  })

  it('publishes the key and state on Back and Forward between pages at the same address', async () => {
    interact(() => store.navigate('/settings/alerts', { state: { find: 'Vibrate' } }))
    const first = store.getSnapshot().location
    interact(() => store.navigate('/settings/alerts', { state: { find: 'Flash the screen' } }))
    const second = store.getSnapshot().location
    expect(second.key).not.toBe(first.key)
    expect(second.state).toEqual({ find: 'Flash the screen' })

    await interactAsync(() => {
      window.history.back()
      return historyTurn()
    })
    expect(store.getSnapshot()).toEqual({ location: first, navType: 'POP' })

    await interactAsync(() => {
      window.history.forward()
      return historyTurn()
    })
    expect(store.getSnapshot()).toEqual({ location: second, navType: 'POP' })
  })

  it('ignores a traversal onto a sheet and back to the same page entry', async () => {
    interact(() => store.navigate('/settings/alerts', { state: { find: 'Vibrate' } }))
    const page = store.getSnapshot()
    window.history.pushState({ openGymSheet: true, __TSR_key: 'sheet', __TSR_index: 2 }, '')
    for (const delta of [-1, 1]) {
      await interactAsync(() => {
        window.history.go(delta)
        return historyTurn()
      })
      expect(store.getSnapshot()).toBe(page)
    }
    expect(window.history.state.openGymSheet).toBe(true)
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

  it('draws a preview with its own params while the address points at a different route', () => {
    window.history.replaceState(null, '', '#/plan/r/r7')
    mount(() => (
      <Page path="/plan/prog/p2" under={true} scrollY={0} motion="fade">
        <RoutePage pathname="/plan/prog/p2" />
      </Page>
    ))
    expect(store.getSnapshot().location.pathname).toBe('/plan/r/r7')
    expect(host.querySelector('.page.under output')?.textContent).toBe('p2')
  })

  it('replaces the history entry when a mounted route redirects', async () => {
    interact(() => store.navigate('/coach/proposal'))
    const length = window.history.length
    const index = window.history.state.__TSR_index
    mount(() => (
      <Page path="/coach/proposal" under={false} scrollY={0} motion="fade">
        <RoutePage pathname="/coach/proposal" />
      </Page>
    ))
    await interactAsync(() => {})
    expect(window.location.hash).toBe('#/coach')
    expect(window.history.length).toBe(length)
    expect(window.history.state.__TSR_index).toBe(index)
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/coach' }, navType: 'REPLACE' })
  })
})
