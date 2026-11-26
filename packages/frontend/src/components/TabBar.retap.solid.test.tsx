/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The tab you are on, tapped again (Solid tab bar): to the top of its page (lib/scroll-top.ts), and
// from the top of Exercises into its search field. A tap on another tab still just switches.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { mediaQueryFixture } from '../browser.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import { cancelGlideCheck } from '../lib/scroll-top.ts'
import TabBar from './TabBar.solid.tsx'
import { DEF, useStore, type StoreUser } from '../store/useStore.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { memoryLocation } from './tabbar.solid.test-util.ts'

let host: HTMLElementTagNameMap['div'],
  root: TestRoot,
  loc: ReturnType<typeof memoryLocation>,
  originalS: import('../store/useStore.ts').ProfileState,
  originalUser: StoreUser | null,
  page: HTMLElementTagNameMap['div'],
  reduce: boolean
const tap = async (label: string) => {
  const b = [...host.querySelectorAll<HTMLElement>('#tabbar button')].find((x) => x.textContent === label)
  await interactAsync(async () => requiredTestValue(b).click())
}
const at = (y: number) => Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
const here = () => loc.getSnapshot().location

beforeEach(() => {
  const store = useStore.getState()
  originalS = store.S
  originalUser = store.user
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: { id: 'test', name: 'test' } })
  reduce = false
  window.matchMedia = vi.fn((q: string) => mediaQueryFixture(reduce && q.includes('reduced-motion'), q))
  window.scrollTo = vi.fn()
  at(0)
  // The page as the shell draws it, with the Library's search field in it.
  page = document.createElement('div')
  page.id = 'app'
  page.innerHTML = '<div class="page"><div class="search"><input class="input"></div></div>'
  document.body.appendChild(page)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  loc = memoryLocation(['/library'])
  interact(() => root.render(() => <TabBar onStart={vi.fn()} />))
})
afterEach(() => {
  cancelGlideCheck()
  interact(() => root.unmount())
  host.remove()
  page.remove()
  document.body.style.position = ''
  useStore.setState({ S: originalS, user: originalUser })
})

describe('tapping the tab you are on', () => {
  it.each(['Home', 'Plan', 'Stats', 'Exercises'])('%s scrolls its page to the top, smoothly', async (label) => {
    const path = { Home: '/home', Plan: '/plan', Stats: '/stats', Exercises: '/library' }[label]
    await interactAsync(async () => loc.navigate(requiredTestValue(path)))
    const key = here().key
    at(3000)
    await tap(label)
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'smooth' })
    expect(here().key).toBe(key) // no navigation, no history entry
  })

  it('jumps with Reduce Motion on', async () => {
    reduce = true
    at(3000)
    await tap('Exercises')
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' })
  })

  it('at the top of Exercises already, goes to the search field', async () => {
    await tap('Exercises')
    expect(window.scrollTo).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(page.querySelector<HTMLElement>('.search input'))
  })

  it('at the top of another tab does nothing', async () => {
    await interactAsync(async () => loc.navigate('/plan'))
    await tap('Plan')
    expect(window.scrollTo).not.toHaveBeenCalled()
    expect(document.activeElement).not.toBe(page.querySelector<HTMLElement>('.search input'))
  })

  it('leaves the page alone under an open sheet', async () => {
    at(3000)
    document.body.style.position = 'fixed'
    await tap('Exercises')
    expect(window.scrollTo).not.toHaveBeenCalled()
  })
})

it('a tap on another tab switches as before and does not scroll', async () => {
  at(3000)
  await tap('Stats')
  expect(here().pathname).toBe('/stats')
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('History lights Stats, and a tap there goes to Stats rather than up History', async () => {
  await interactAsync(async () => loc.navigate('/history'))
  at(3000)
  await tap('Stats')
  expect(here().pathname).toBe('/stats')
  expect(window.scrollTo).not.toHaveBeenCalled()
})
