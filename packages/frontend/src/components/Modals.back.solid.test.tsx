/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A page opened from a sheet (#/workout ⋯ > Workout settings > All settings) takes over the
// sheet's history entry (closeThenNav), and the router numbers the new page from that entry's
// state. The sheet's entry carried no number, so Settings read index 0, and its back button went
// up to the Settings root instead of back to the workout that Android's back returns to.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import Modals from './Modals.tsx'
import { useUI } from '../store/useUI.ts'
import { closeThenNav, nav, setNav } from '../lib/nav.ts'
import { createAppRouter } from '../router/app-routes.ts'
import { appHashHistory } from '../router/app-history.ts'
import { createBridgeStore } from '../router/location-store.ts'
import { setAppLocationStore } from '../router/location-store.ts'
import { RouterBridge } from '../router/RouterBridge.solid.tsx'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

// The app's router as the shell sets it up (App.solid.tsx): @solidjs/router on the app's hash
// history, published to the store React reads, with the React Modals in an island.
let root: TestRoot
let here: string
let stop: () => void

beforeEach(async () => {
  history.replaceState(null, '', '#/home')
  const el = document.createElement('div')
  document.body.appendChild(el)
  root = mountRoot(el)
  const store = createBridgeStore({ pathname: '/home', search: '', hash: '', state: null, key: 'default' })
  setAppLocationStore(store)
  setNav(store.navigate)
  stop = store.subscribe(() => {
    here = store.getSnapshot().location.pathname
  })
  const Router = createAppRouter(appHashHistory())
  await interactAsync(async () => {
    root.render(() => (
      <Router>
        {() => (
          <>
            <RouterBridge store={store} />
            <ReactIsland component={Modals} />
          </>
        )}
      </Router>
    ))
  })
  await interactAsync(async () => {
    nav('/workout')
  })
})

afterEach(async () => {
  stop()
  await interactAsync(async () => {
    root.unmount()
  })
  useUI.setState({ sheets: [] })
})

describe("a page that takes over a sheet's history entry", () => {
  // Settings' back goes back while the entry's number (__TSR_index) > 0, and up to its parent page otherwise.
  it('keeps its place in history, one past the page the sheet opened on', async () => {
    const workout = history.state.__TSR_index
    let close: { (): void; (): void }
    await interactAsync(async () => {
      useUI.getState().openSheet((c) => {
        close = c
        return null
      })
    })
    await interactAsync(async () => {
      closeThenNav(close, '/settings/workout')
    })
    expect(here).toBe('/settings/workout')
    expect(history.state.__TSR_index).toBe(workout + 1)
  })

  it('a page pushed from under an open sheet is numbered after the sheet', async () => {
    const workout = history.state.__TSR_index
    await interactAsync(async () => {
      useUI.getState().openSheet(() => null)
    })
    await interactAsync(async () => {
      nav('/settings')
    })
    expect(history.state.__TSR_index).toBe(workout + 2)
  })
})
