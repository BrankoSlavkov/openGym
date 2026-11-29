/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import type { Element as SolidElement } from 'solid-js'
import { requiredTestValue } from '../test-required.ts'
// The admin drill-down (QA C16): a profile whose stored workouts hold a null or otherwise
// shapeless entry must still open, because the sheet host sits outside the route's
// ErrorBoundary — a throw here blanked the whole app and left the account un-disableable.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Admin from './Admin.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => ({
  answers: {} as import('./admin.test-util.ts').AdminAnswerFixtures,
  sheets: [] as NonNullable<import('../store/useUI.ts').SheetEntry['view']>[],
  navs: [] as unknown[][],
}))
vi.mock('../lib/api.ts', () => ({
  api: (path: string) => {
    const key = path.split('?')[0]
    return key in mocks.answers ? Promise.resolve(mocks.answers[key]) : Promise.reject(new Error('not found'))
  },
}))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({
    user: { id: 'adm', name: 'Admin', admin: true },
    S: {} as import('../lib/domain-types.ts').AppState,
  })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  useStore.select = (selector: Parameters<typeof useStore>[0]) => () => useStore(selector)
  useStore.subscribe = () => () => {}
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: () => {},
    openSheet: (
      _render: import('../store/useUI.ts').SheetEntry['render'],
      opts: import('../store/useUI.ts').SheetOptions,
    ) => {
      mocks.sheets.push(requiredTestValue(opts.view))
      return { close: () => {} }
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/solid-location.solid.ts', () => ({ useAppLocation: () => () => ({ state: null }) }))
vi.mock('../lib/nav.ts', async (original) => ({
  ...(await original<typeof import('../lib/nav.ts')>()),
  nav: (...args: unknown[]) => mocks.navs.push(args),
}))
vi.mock('./AdminCoach.solid.tsx', () => ({ default: () => null }))

const mounted: TestRoot[] = []
function render(el: () => SolidElement) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}
const settle = () => interact(() => new Promise((r) => setTimeout(r, 0)))

const good = {
  id: 'w1',
  name: 'Push day',
  d: '2026-09-10',
  start: 1000,
  end: 61000,
  entries: [{ sets: [{ done: true }, { done: false }] }],
}

beforeEach(() => {
  document.body.innerHTML = ''
  mocks.sheets.length = 0
  mocks.navs.length = 0
  mocks.answers = {
    '/api/admin/users': {
      users: [{ id: 'u1', name: 'Mallory', workouts: 2, lastSync: null, disabled: false }],
      invite_only: false,
    },
    '/api/admin/invites': { invites: [] },
    '/api/admin/audit': { rows: [] },
    '/api/admin/user': {
      user: { id: 'u1', name: 'Mallory', created: '2026-09-01T00:00:00Z', disabled: false, admin: false },
      unit: 'kg',
      lastSync: null,
      routines: [],
      bodyweight: [],
      // What GET /api/admin/user hands over for a document written before PUT /api/data dropped
      // such entries: a null, and a bare object without entries, next to a real session.
      workouts: [null, good, {}],
    },
  }
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('Admin user drill-down', () => {
  it('opens a profile with malformed workout entries and still offers "Disable account"', async () => {
    const page = render(() => <Admin />)
    await settle()
    const row = [...page.querySelectorAll<HTMLElement>('.item')].find((el) => el.textContent.includes('Mallory'))
    expect(row).toBeTruthy()
    interact(() => requiredTestValue(row).click())
    expect(mocks.sheets.length).toBe(1)
    const sheet = render(() => mocks.sheets[0](() => {}))
    await settle()
    const buttons = [...sheet.querySelectorAll<HTMLButtonElement>('button')].map((b) => b.textContent)
    expect(buttons).toContain('Disable account')
    // The one real session is listed; the two shapeless entries are skipped, not drawn as blanks.
    const rows = [...sheet.querySelectorAll<HTMLElement>('.list > div')]
    expect(rows.length).toBe(1)
    expect(rows[0].textContent).toContain('Push day')
    expect(rows[0].textContent).toContain('1 sets')
  })
})

// The users call failing, or answering without a list, used to leave "Loading…" up for good —
// what a paired phone that had lost its pairing showed its admin, and all it showed.
describe('Admin when the users cannot be loaded', () => {
  const text = (page: HTMLDivElement) => page.textContent
  it('an answer without a list is an error, not an endless "Loading…"', async () => {
    mocks.answers['/api/admin/users'] = {}
    const page = render(() => <Admin />)
    await settle()
    expect(text(page)).not.toContain('Loading…')
    expect(text(page)).toContain('Could not load the users')
    expect(text(page)).toContain('The server answered without a list of users.')
  })

  it('a failed call says why, and "Try again" loads the list once the server answers', async () => {
    delete mocks.answers['/api/admin/users']
    const page = render(() => <Admin />)
    await settle()
    expect(requiredTestValue(page.querySelector<HTMLElement>('[role="alert"]')).textContent).toContain('not found')

    mocks.answers['/api/admin/users'] = {
      users: [{ id: 'u1', name: 'Mallory', workouts: 2, lastSync: null, disabled: false }],
      invite_only: false,
    }
    const retry = [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Try again')
    interact(() => requiredTestValue(retry).click())
    await settle()
    expect(page.querySelector<HTMLElement>('[role="alert"]')).toBeNull()
    expect(text(page)).toContain('1 users')
    expect([...page.querySelectorAll<HTMLElement>('.item')].some((el) => el.textContent.includes('Mallory'))).toBe(true)
  })

  it('a list that loaded stays up when a later update fails, marked as the last one', async () => {
    const page = render(() => <Admin />)
    await settle()
    delete mocks.answers['/api/admin/users']
    const refresh = page.querySelector<HTMLElement>('[aria-label="refresh"]')
    interact(() => requiredTestValue(refresh).click())
    await settle()
    expect(text(page)).toContain('The last update failed')
    expect([...page.querySelectorAll<HTMLElement>('.item')].some((el) => el.textContent.includes('Mallory'))).toBe(true)
  })
})

// One owner, any number of admins: only the owner sees the role buttons and the log's clear.
describe('Admin roles', () => {
  const openMallory = async () => {
    const page = render(() => <Admin />)
    await settle()
    interact(() =>
      requiredTestValue(
        [...page.querySelectorAll<HTMLElement>('.item')].find((el) => el.textContent.includes('Mallory')),
      ).click(),
    )
    const sheet = render(() => mocks.sheets[0](() => {}))
    await settle()
    return { page, buttons: [...sheet.querySelectorAll<HTMLButtonElement>('button')].map((b) => b.textContent) }
  }
  it('the owner can make someone an admin, and clear the log', async () => {
    requiredTestValue(requiredTestValue(mocks.answers['/api/admin/users']).users).push({
      id: 'adm',
      name: 'Admin',
      admin: true,
      owner: true,
      workouts: 0,
    })
    mocks.answers['/api/admin/audit'] = { events: [], enabled: true, total: 0, retention: {} }
    const { page, buttons } = await openMallory()
    expect(buttons).toContain('Make admin')
    expect(page.querySelector<HTMLElement>('[aria-label="clear log"]')).toBeTruthy()
    expect(page.textContent).toContain('owner')
  })
  it('an admin who is not the owner gets neither', async () => {
    requiredTestValue(requiredTestValue(mocks.answers['/api/admin/users']).users).push({
      id: 'adm',
      name: 'Admin',
      admin: true,
      owner: false,
      workouts: 0,
    })
    mocks.answers['/api/admin/audit'] = { events: [], enabled: true, total: 0, retention: {} }
    const { page, buttons } = await openMallory()
    expect(buttons).not.toContain('Make admin')
    expect(buttons).toContain('Disable account')
    expect(page.querySelector<HTMLElement>('[aria-label="clear log"]')).toBeNull()
  })
})

// The phone opens the dashboard from Settings › Account, whose own back steps back in history.
// A back here that pushed /settings/account sent that one straight to the dashboard again.
describe('Admin back button', () => {
  afterEach(() => window.history.replaceState(null, ''))

  it('steps back the way it came', async () => {
    window.history.replaceState({ __TSR_index: 2 }, '')
    const page = render(() => <Admin />)
    await settle()
    interact(() => requiredTestValue(page.querySelector<HTMLElement>('[aria-label="Back"]')).click())
    expect(mocks.navs).toEqual([[-1]])
  })

  it('opened with nothing behind it, goes up to Settings › Account', async () => {
    window.history.replaceState({ idx: 0 }, '')
    const page = render(() => <Admin />)
    await settle()
    interact(() => requiredTestValue(page.querySelector<HTMLElement>('[aria-label="Back"]')).click())
    expect(mocks.navs).toEqual([['/settings/account', { replace: true }]])
  })
})
