import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Home and Plan both offer the starter plan to someone who has no routines yet. Both used to
// wire the button straight to the loader, which quietly handed the click event in as the plan
// id and loaded nothing at all — so both entry points are pinned here.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import { starterPlanSheet } from '../sheets.tsx'
import { createComponent } from 'solid-js'
import Home from './Home.solid.tsx'
import Plan from './Plan.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
// Home (Solid) opens the chooser from the lazy sheet chunk, Plan (React) through sheets.tsx: one spy for both.
const chooser = vi.hoisted(() => ({ fn: null as null | (() => void) }))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<typeof import('../components/sheets/solid-sheets-lazy.ts')>()),
  starterPlanSheet: () => chooser.fn?.(),
}))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  bwSheet: vi.fn(),
  goalSheet: vi.fn(),
  dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(),
  startFlow: vi.fn(),
  bwDeltaColor: () => '',
  weighInsSheet: vi.fn(),
  dayAssignSheet: vi.fn(),
  planToolsSheet: vi.fn(),
}))

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  vi.mocked(starterPlanSheet).mockClear()
  chooser.fn = starterPlanSheet
  useStore.setState((s) => ({
    S: legacyProfileFixture({ ...requiredTestValue(s.S), routines: [], week: {}, active: null }),
    user: null,
  }))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const starterButton = () =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Load starter plan')

// Home is Solid (C1), drawn as a Solid view; Plan is still React.
const draw = { Home: () => root.render(() => createComponent(Home, {})), Plan: () => root.render(<Plan />) }
describe.each([['Home' as const], ['Plan' as const]])('%s empty state', (name) => {
  it('opens the starter plan chooser instead of loading one plan blind', () => {
    void interact(() => draw[name]())
    const button = starterButton()
    expect(button).toBeTruthy()

    interact(() => {
      requiredTestValue(button).click()
    })
    expect(starterPlanSheet).toHaveBeenCalledTimes(1)
  })

  it('drops the offer once the user has routines', () => {
    useStore.setState((s) => ({
      S: legacyProfileFixture({
        ...requiredTestValue(s.S),
        routines: [{ id: 'r', name: 'Mine', emoji: 'star', ex: [] }],
      }),
    }))
    void interact(() => draw[name]())
    expect(starterButton()).toBeFalsy()
  })
})
