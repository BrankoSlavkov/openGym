// @vitest-environment happy-dom
// The Settings screen in Solid (migration-plan.md, D4): the route (an unknown or hidden page goes back
// to the root, a search hit's row comes from the history entry), the root (account card, page rows
// with their values, the admin's Coach row, the search), and a page (its own chunk, kept through
// store edits, a page that throws contained under its back button). settings-pages.test.tsx has
// the pages' rows and the flash.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import SettingsScreen from './settings/SettingsScreen.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { setNav } from '../lib/nav.ts'
import { createMemoryLocationStore, setAppLocationStore } from '../router/location-store.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import type { PageId } from './settings-pages.ts'

vi.mock('../lib/api.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api.ts')>()),
  api: vi.fn(async () => ({})),
}))
// A page that throws, for the containment case.
vi.mock('./ApiTokens.tsx', () => ({
  default: () => {
    throw new Error('boom')
  },
}))
Reflect.set(globalThis, '__APP_VERSION__', 'test')

let root: TestRoot, host: HTMLDivElement
let loc: ReturnType<typeof createMemoryLocationStore>
const navs: unknown[][] = []
const screen = (page: PageId | null) => interact(() => root.render(() => <SettingsScreen page={page} />))
const route = (path: string, state?: unknown) => {
  loc = createMemoryLocationStore(['/home'])
  loc.navigate(path, state === undefined ? undefined : { state })
  setAppLocationStore(loc)
  setNav(loc.navigate)
  const page = path.split('/')[2]
  interact(() => root.render(() => <Settings pathname={path} params={page ? { page } : {}} />))
}
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title)
const value = (title: string) => rowTitled(title)?.querySelector('.lrow-v')?.textContent ?? null
const settle = () => interactAsync(() => new Promise((r) => setTimeout(r, 0)))

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  navs.length = 0
  setNav((...a: unknown[]) => {
    navs.push(a)
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('the Settings root', () => {
  it('names the Focus layout in the Workout row, and follows the profile', () => {
    useStore.setState((s) => ({ S: { ...s.S, workoutView: 'focus', restSec: 90 } }))
    screen(null)
    expect(value('Workout')).toBe('1:30 rest · Focus')
    expect(value('Workout')).not.toContain('undefined')
    const row = rowTitled('Workout')
    interact(() => useStore.getState().update((s) => void (s.restSec = 0)))
    expect(value('Workout')).toBe('No rest timer · Focus')
    expect(rowTitled('Workout')).toBe(row) // the row is kept, only its value changes
    expect(host.querySelector('.sp-version')?.textContent).toBe('RepLedger vtest')
  })

  it('the account card: a guest, then an account whose sync needs a look', () => {
    screen(null)
    const card = () => host.querySelector<HTMLElement>('.sp-acct')
    expect(card()?.querySelector('.lrow-t')?.textContent).toBe('Guest')
    expect(card()?.querySelector('[data-avatar]')?.getAttribute('data-avatar')).toBe('none')
    interact(() =>
      useStore.setState((st) => ({ user: { id: 'u1', name: 'dana' } as never, sync: { ...st.sync, status: 'error' } })),
    )
    expect(card()?.querySelector('.lrow-t')?.textContent).toBe('dana')
    expect(card()?.querySelector('.lrow-s')?.textContent).toBe('Sync needs a look')
    expect(card()?.querySelector('[data-avatar]')?.textContent).toBe('D')
    interact(() => card()?.click())
    expect(navs.at(-1)).toEqual(['/settings/account'])
  })

  it('offers an admin the AI Coach row only while the server has the Coach', () => {
    useStore.setState({ user: { id: 'u1', name: 'A', admin: true } as never })
    screen(null)
    expect(rowTitled('AI Coach')).toBeUndefined()
    expect(rowTitled('Use your subscription')).toBeTruthy()
    interact(() => useStore.setState({ config: { coach: { enabled: true } } as never }))
    expect(value('AI Coach')).toBe('Admin')
    interact(() => rowTitled('AI Coach')?.click())
    expect(navs.at(-1)).toEqual(['/admin', { state: { section: 'coach' } }])
  })

  it('searches every row, opens a hit with its row to flash, and says when nothing matches', () => {
    screen(null)
    interact(() => typeInto(host.querySelector('.sp-search input'), 'vibrate'))
    expect(host.querySelector('.sect-t')?.textContent).toMatch(/^\d+ results?$/)
    expect(host.querySelector('.sp-acct')).toBeNull()
    interact(() => rowTitled('Vibrate')?.click())
    expect(navs.at(-1)).toEqual(['/settings/alerts', { state: { find: 'Vibrate' } }])
    interact(() => typeInto(host.querySelector('.sp-search input'), 'zzqx'))
    expect(host.querySelector('.sp-empty')?.textContent).toBe('No setting matches “zzqx”.')
    interact(() => host.querySelector<HTMLElement>('.searchf .clear')?.click())
    expect(host.querySelector('.sp-acct')).not.toBeNull()
  })
})

describe('the Settings route', () => {
  it('sends an unknown page, and one this account does not have, back to the root', async () => {
    route('/settings/nope')
    await settle()
    expect(loc.getSnapshot().location.pathname).toBe('/settings')
    useStore.setState({ user: { id: 'u1', name: 'A' } as never }) // a server without trainers
    route('/settings/trainer')
    await settle()
    expect(loc.getSnapshot().location.pathname).toBe('/settings')
  })

  it('draws a page and flashes the row a search hit left on its history entry', async () => {
    route('/settings/alerts', { find: 'Flash the screen' })
    expect(host.querySelector('.sp-title')?.textContent).toBe('Timer alerts')
    await vi.waitFor(() => expect(rowTitled('Flash the screen')?.classList.contains('sp-flash')).toBe(true))
  })

  it('flashes each entry’s search hit while keeping the same Settings page mounted', async () => {
    const path = '/settings/alerts'
    route(path, { find: 'Flash the screen' })
    const flashed = (title: string) => rowTitled(title)?.classList.contains('sp-flash')
    await vi.waitFor(() => expect(flashed('Flash the screen')).toBe(true))
    const row = rowTitled('Vibrate')

    interact(() => loc.navigate(path, { state: { find: 'Vibrate' } }))
    expect(rowTitled('Vibrate')).toBe(row)
    expect(flashed('Vibrate')).toBe(true)
    expect(flashed('Flash the screen')).toBe(false)

    row?.classList.remove('sp-flash')
    interact(() => loc.navigate(path, { state: { find: 'Vibrate' } }))
    expect(flashed('Vibrate')).toBe(true)

    interact(() => loc.navigate(-2))
    expect(flashed('Flash the screen')).toBe(true)
    expect(flashed('Vibrate')).toBe(false)
  })

  it('links the source code to its home on GitHub, on About & updates', async () => {
    route('/settings/about')
    expect(host.querySelector('.sp-title')?.textContent).toBe('About & updates')
    await vi.waitFor(() => expect(host.querySelector('.sp-version')).toBeTruthy())
    const link = [...host.querySelectorAll<HTMLAnchorElement>('a')].find((a) => a.textContent === 'Source code')
    expect(link?.getAttribute('href')).toBe('https://github.com/DuarteSantos8/openGym')
  })
})

describe('a Settings page', () => {
  it('draws Modules, and keeps it through a store edit', async () => {
    screen('modules')
    await vi.waitFor(() => expect(host.querySelector('.modules')).not.toBeNull())
    const page = host.querySelector('.modules')
    const sw = [...host.querySelectorAll<HTMLElement>('[role="switch"]')].find(
      (s) => s.getAttribute('aria-label') === 'Motivation',
    )
    await interactAsync(async () => sw?.click())
    expect(useStore.getState().S.modules).toEqual({ motivation: false })
    expect(host.querySelector('.modules')).toBe(page)
    expect(sw?.getAttribute('aria-checked')).toBe('false')
  })

  it('contains a page that throws, under its own back button', async () => {
    useStore.setState({ user: { id: 'u1', name: 'A' } as never, config: { api_tokens: true } as never })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    screen('api-tokens')
    await vi.waitFor(() => expect(host.textContent).toContain('This screen could not be drawn.'))
    expect(host.querySelector('.sp-back')?.textContent).toBe('Connections')
    error.mockRestore()
  })
})
