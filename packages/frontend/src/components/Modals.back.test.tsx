// @vitest-environment happy-dom
// A page opened from a sheet (#/workout ⋯ > Workout settings > All settings) takes over the
// sheet's history entry (closeThenNav), and the router numbers the new page from that entry's
// state. The sheet's entry carried no number, so Settings read index 0, and its back button went
// up to the Settings root instead of back to the workout that Android's back returns to.
import React from 'react'
import { createHashHistory } from '@tanstack/react-router'
import { AppRouterProvider, useNavigate, useLocation } from '../router/hooks.tsx'
import { createAppRouter } from '../router/routes.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import Modals from './Modals.tsx'
import { useUI } from '../store/useUI.ts'
import { closeThenNav, nav, setNav } from '../lib/nav.ts'
import { interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


let root: TestRoot, router: ReturnType<typeof createAppRouter>
let here: string
function Shell() {
  setNav(useNavigate())
  here = useLocation().pathname
  return null
}

beforeEach(async () => {
  history.replaceState(null, '', '#/home')
  const el = document.createElement('div')
  document.body.appendChild(el)
  root = mountRoot(el)
  await interactAsync(async () => {
    router = createAppRouter(createHashHistory())
    root.render(
      <AppRouterProvider router={router}>
        <Shell />
        <Modals />
      </AppRouterProvider>,
    )
  })
  await interactAsync(async () => {
    nav('/workout')
  })
})

afterEach(async () => {
  await interactAsync(async () => {
    root.unmount()
  })
  router.history.destroy()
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
