/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Explore muscles (Solid): the header and back button, `?m=` opening on a muscle, and the
// explorer (still React, in an island) following the list-or-cards setting.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import Muscles from './Muscles.solid.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { setNav } from '../lib/nav.ts'
import { createMemoryLocationStore, setAppLocationStore } from '../router/location-store.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot
let host: HTMLDivElement
let loc: ReturnType<typeof createMemoryLocationStore>
const draw = (entries: string[], state?: unknown) => {
  loc = createMemoryLocationStore(entries.slice(0, -1).concat([]))
  loc.navigate(entries.at(-1)!, state === undefined ? undefined : { state })
  setAppLocationStore(loc)
  setNav(loc.navigate)
  interact(() => root.render(() => <Muscles />))
}

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('Explore muscles (Solid)', () => {
  it('goes back to the Library, or to Stats when it came from there', () => {
    draw(['/library', '/muscles'])
    const back = $(host, '[data-back]')
    expect(back.getAttribute('data-back')).toBe('/library')
    expect(back.getAttribute('aria-label')).toBe('Exercises')
    expect(back.querySelector('svg[data-icon="chevronLeft"]')).not.toBeNull()
    interact(() => back.click())
    expect(loc.getSnapshot().location.pathname).toBe('/library')
    interact(() => root.unmount())
    root = mountRoot(host)
    draw(['/stats', '/muscles'], { from: '/stats' })
    expect($(host, '[data-back]').getAttribute('data-back')).toBe('/stats')
  })

  it('opens on the muscle in ?m=, and the results follow the list-or-cards setting', () => {
    useStore.setState((s) => ({ S: { ...s.S, exerciseView: 'cards' } }))
    draw(['/library', '/muscles?m=chest'])
    expect(host.querySelector('h1')!.textContent).toBe('Explore muscles')
    interact(() => $(host, '.chip[aria-pressed]').click())
    expect($(host, '.list').classList.contains('ex-grid')).toBe(true)
    const toggle = host.querySelector<HTMLButtonElement>('button[aria-label="Cards"]')!
    expect(toggle.parentElement!.classList.contains('search-row')).toBe(true)
    expect(toggle.closest('.hdr')).toBeNull()
  })
})
