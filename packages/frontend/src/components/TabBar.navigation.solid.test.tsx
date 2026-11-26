/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Root tabs are peers in history (Solid tab bar): switching replaces, a detail page still pushes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import TabBar from './TabBar.solid.tsx'
import { DEF, useStore, type StoreUser } from '../store/useStore.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { memoryLocation } from './tabbar.solid.test-util.ts'

let host: HTMLElementTagNameMap['div'],
  root: TestRoot,
  loc: ReturnType<typeof memoryLocation>,
  originalS: import('../store/useStore.ts').ProfileState,
  originalUser: StoreUser | null,
  onStart: import('vite-plus/test').Mock<() => void>
beforeEach(() => {
  const store = useStore.getState()
  originalS = store.S
  originalUser = store.user
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: { id: 'test', name: 'test' } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  onStart = vi.fn()
  loc = memoryLocation(['/home'])
  interact(() => root.render(() => <TabBar onStart={onStart} />))
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  useStore.setState({ S: originalS, user: originalUser })
})
const tap = async (label: string) => {
  const button = [...host.querySelectorAll('button')].find((b) => b.textContent === label)
  expect(button).toBeTruthy()
  await interactAsync(async () => requiredTestValue(button).click())
}
const go = async (to: string | number) => {
  await interactAsync(async () => loc.navigate(to))
}
const here = () => loc.getSnapshot().location

describe('root tab history', () => {
  it('does not accumulate a back stack when switching tabs repeatedly', async () => {
    for (let i = 0; i < 3; i++) {
      for (const label of ['Plan', 'Stats', 'Exercises', 'Home']) await tap(label)
    }
    await tap('Plan')
    expect(here().pathname).toBe('/plan')
    await go(-1)
    expect(here().pathname).toBe('/plan')
  })

  it('ignores a tap on the current root, but clears a tab query when returning to its root', async () => {
    const key = here().key
    await tap('Home')
    expect(here().key).toBe(key)
    await go('/stats?range=month')
    await tap('Stats')
    expect(here().pathname).toBe('/stats')
    expect(here().search).toBe('')
  })

  it('still pushes a detail page and returns to the tab it opened from', async () => {
    await tap('Plan')
    await go('/plan/r/one')
    await go(-1)
    expect(here().pathname).toBe('/plan')
    await go('/settings/workout')
    await go(-1)
    expect(here().pathname).toBe('/plan')
  })

  it('opens a different tab root from a nested page of the active tab', async () => {
    await go('/plan/r/one')
    await tap('Plan')
    expect(here().pathname).toBe('/plan')
    expect(loc.getSnapshot().navType).toBe('REPLACE')
  })

  it('preserves the workout chooser return path', async () => {
    useStore.setState({ S: { ...useStore.getState().S, routines: [] } })
    await tap('Start')
    expect(here().pathname).toBe('/workout')
    await go(-1)
    expect(here().pathname).toBe('/home')
    expect(onStart).not.toHaveBeenCalled()
  })
})
