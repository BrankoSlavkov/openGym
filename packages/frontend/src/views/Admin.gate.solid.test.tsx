/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vite-plus/test'
import { RouterBridge } from '../router/RouterBridge.solid.tsx'
import { createAppRouter } from '../router/app-routes.ts'
import { appHashHistory } from '../router/app-history.ts'
import { createBridgeStore } from '../router/location-store.ts'
import { setNav } from '../lib/nav.ts'
import { useStore } from '../store/useStore.ts'
import { RoutePage } from '../shell/Page.solid.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot | undefined

afterEach(() => {
  interact(() => {
    root?.unmount()
    useStore.setState({ user: null, ready: false })
  })
  setNav(() => {})
  document.body.replaceChildren()
})

it('replaces a direct Admin link with Home for a signed-in non-admin', async () => {
  const getAdmin = vi.fn()
  vi.stubGlobal('fetch', getAdmin)
  try {
    window.history.replaceState(null, '', '#/admin')
    useStore.setState({ ready: true, user: { id: 'fixture-member', admin: false } })
    const store = createBridgeStore({ pathname: '/admin', search: '', hash: '', state: null, key: 'default' })
    setNav(store.navigate)
    const Router = createAppRouter(appHashHistory())
    const host = document.body.appendChild(document.createElement('div'))
    const mounted = mountRoot(host)
    root = mounted
    await interactAsync(() =>
      mounted.render(() => (
        <Router>
          {() => (
            <>
              <RouterBridge store={store} />
              <RoutePage pathname="/admin" />
            </>
          )}
        </Router>
      )),
    )
    expect(window.location.hash).toBe('#/home')
    expect(store.getSnapshot().navType).toBe('REPLACE')
    expect(host.textContent).not.toContain('Admin')
    expect(getAdmin).not.toHaveBeenCalled()
    // The shell eagerly loads its Home and Plan code. Let it settle before tearing down the DOM.
    await vi.dynamicImportSettled()
  } finally {
    vi.unstubAllGlobals()
  }
})
