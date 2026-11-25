import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { TestRouter, createTestRouter } from '../router/testing.tsx'
import { locationStoreFor } from '../router/hooks.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import TabBar from './TabBar.tsx'
import { DEF, useStore, type StoreUser } from '../store/useStore.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root, router: ReturnType<typeof createTestRouter>, originalS: import('../store/useStore.ts').ProfileState, originalUser: StoreUser|null, onStart: import('vite-plus/test').Mock<() => void>
beforeEach(() => {
  const store = useStore.getState()
  originalS = store.S
  originalUser = store.user
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: { id: 'test', name: 'test' } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  onStart = vi.fn()
  router = createTestRouter(['/home'])
  void act(() =>
    root.render(
      <TestRouter router={router}>
        <TabBar onStart={onStart} />
      </TestRouter>,
    ),
  )
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  useStore.setState({ S: originalS, user: originalUser })
})
const tap = async (label: string) => {
  const button = [...host.querySelectorAll('button')].find((b) => b.textContent === label)
  expect(button).toBeTruthy()
  await act(async () => requiredTestValue(button).click())
}
const go = async (to: string|number) => {
  await act(async () => locationStoreFor(router).navigate(to))
}

describe('root tab history', () => {
  it('does not accumulate a back stack when switching tabs repeatedly', async () => {
    for (let i = 0; i < 3; i++) {
      for (const label of ['Plan', 'Stats', 'Exercises', 'Home']) await tap(label)
    }
    await tap('Plan')
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/plan')
    await go(-1)
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/plan')
  })

  it('ignores a tap on the current root, but clears a tab query when returning to its root', async () => {
    const key = locationStoreFor(router).getSnapshot().location.key
    await tap('Home')
    expect(locationStoreFor(router).getSnapshot().location.key).toBe(key)
    await go('/stats?range=month')
    await tap('Stats')
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/stats')
    expect(locationStoreFor(router).getSnapshot().location.search).toBe('')
  })

  it('still pushes a detail page and returns to the tab it opened from', async () => {
    await tap('Plan')
    await go('/plan/r/one')
    await go(-1)
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/plan')
    await go('/settings/workout')
    await go(-1)
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/plan')
  })

  it('opens a different tab root from a nested page of the active tab', async () => {
    await go('/plan/r/one')
    await tap('Plan')
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/plan')
    expect(locationStoreFor(router).getSnapshot().navType).toBe('REPLACE')
  })

  it('preserves the workout chooser return path', async () => {
    useStore.setState({ S: { ...useStore.getState().S, routines: [] } })
    await tap('Start')
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/workout')
    await go(-1)
    expect(locationStoreFor(router).getSnapshot().location.pathname).toBe('/home')
    expect(onStart).not.toHaveBeenCalled()
  })
})
