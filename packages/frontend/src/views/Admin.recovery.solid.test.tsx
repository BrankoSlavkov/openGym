/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import type { Element as SolidElement } from 'solid-js'
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Admin from './Admin.solid.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

/* "Recovery code" in a user's drill-down (#584): on every instance, for a profile that is not an
   admin; for an admin only when the viewer is the owner; never for the owner (whose way back is
   the server command) or oneself. Asks first, then shows the code exactly once, locked. */
const mocks = vi.hoisted(() => ({
  answers: {} as Record<string, import('../lib/domain-types.ts').AppState | undefined>,
  sheets: [] as {
    render: NonNullable<import('../store/useUI.ts').SheetEntry['view']>
    opts?: import('../store/useUI.ts').SheetOptions
  }[],
  posts: [] as { path: string; body: unknown }[],
  me: { id: 'adm', name: 'Admin', admin: true },
}))
vi.mock('../lib/api.ts', () => ({
  api: (path: string, init: { method: string; body: string }) => {
    if (init?.method === 'POST') mocks.posts.push({ path, body: JSON.parse(init.body) })
    const key = path.split('?')[0]
    return key in mocks.answers ? Promise.resolve(mocks.answers[key]) : Promise.reject(new Error('not found'))
  },
}))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({ user: mocks.me, S: {} as import('../lib/domain-types.ts').AppState })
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
      render: import('../store/useUI.ts').SheetEntry['render'],
      opts?: import('../store/useUI.ts').SheetOptions,
    ) => {
      mocks.sheets.push({ render: requiredTestValue(opts?.view), opts })
      return { close: () => {} }
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/solid-location.solid.ts', () => ({ useAppLocation: () => () => ({ state: null }) }))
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
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === text)

const detail = (extra?: {
  recoveryUntil?: number
  admin?: boolean
  owner?: boolean
  disabled?: boolean
}): import('../lib/domain-types.ts').AppState => ({
  user: { id: 'u1', name: 'Mallory', created: '2026-09-01T00:00:00Z', disabled: false, admin: false, ...extra },
  unit: 'kg',
  lastSync: null,
  routines: [],
  bodyweight: [],
  workouts: [],
})
async function openMallory() {
  const page = render(() => <Admin />)
  await settle()
  interact(() =>
    requiredTestValue(
      [...page.querySelectorAll<HTMLElement>('.item')].find((el) => el.textContent.includes('Mallory')),
    ).click(),
  )
  const sheet = render(() => requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
  await settle()
  return sheet
}

beforeEach(() => {
  document.body.innerHTML = ''
  mocks.sheets.length = 0
  mocks.posts.length = 0
  mocks.me = { id: 'adm', name: 'Admin', admin: true }
  mocks.answers = {
    '/api/admin/users': {
      users: [{ id: 'u1', name: 'Mallory', workouts: 0, lastSync: null, disabled: false }],
      invite_only: false,
    },
    '/api/admin/invites': { invites: [] },
    '/api/admin/audit': { events: [], total: 0, enabled: true, retention: { days: 90 }, ip_mode: 'off' },
    '/api/admin/user/recovery': { ok: true, name: 'Mallory', code: 'K7WQ-2MZP-4HXA', expires: Date.now() + 86400000 },
  }
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('Admin → Recovery code', () => {
  it('is there for a plain profile on an instance without password sign-in, asks, then shows the code once, locked', async () => {
    mocks.answers['/api/admin/user'] = detail()
    const sheet = await openMallory()
    interact(() => requiredTestValue(button(sheet, 'Recovery code')).click())
    const prompt = render(() => requiredTestValue(mocks.sheets.at(-1)).render(() => {}))
    expect(prompt.querySelector('h3')?.textContent).toBe('Recovery code for Mallory?')
    expect(prompt.textContent).not.toMatch(/—/)
    const confirm = requiredTestValue(button(prompt, 'Create recovery code'))
    await interactAsync(() => confirm.click())
    await settle()
    expect(mocks.posts).toEqual([{ path: '/api/admin/user/recovery', body: { id: 'u1' } }])
    const shown = mocks.sheets.at(-1)
    expect(requiredTestValue(shown).opts).toMatchObject({ locked: true })
    const code = render(() => requiredTestValue(shown).render(() => {}))
    expect(code.textContent).toContain('K7WQ-2MZP-4HXA')
    expect(code.textContent).toContain('Lost access?')
  })
  it('shows until when an unused one is good', async () => {
    mocks.answers['/api/admin/user'] = detail({ recoveryUntil: Date.now() + 3600000 })
    const sheet = await openMallory()
    expect(sheet.textContent).toContain('recovery code until')
  })
  it('for an admin only when the viewer is the owner', async () => {
    mocks.answers['/api/admin/user'] = detail({ admin: true })
    expect(button(await openMallory(), 'Recovery code')).toBeUndefined()
  })
  it('the owner may make one for an admin', async () => {
    mocks.answers['/api/admin/users'] = {
      users: [
        { id: 'adm', name: 'Admin', owner: true, admin: true, workouts: 0 },
        { id: 'u1', name: 'Mallory', workouts: 0, lastSync: null, disabled: false },
      ],
      invite_only: false,
    }
    mocks.answers['/api/admin/user'] = detail({ admin: true })
    expect(button(await openMallory(), 'Recovery code')).toBeTruthy()
  })
  it('never for the owner, who gets the server command instead, nor for a disabled profile', async () => {
    mocks.answers['/api/admin/user'] = detail({ admin: true, owner: true })
    const owner = await openMallory()
    expect(button(owner, 'Recovery code')).toBeUndefined()
    expect(owner.textContent).toContain('node recover.js')
    mocks.answers['/api/admin/user'] = detail({ disabled: true })
    expect(button(await openMallory(), 'Recovery code')).toBeUndefined()
  })
  it('never for oneself', async () => {
    mocks.me = { id: 'u1', name: 'Mallory', admin: true }
    mocks.answers['/api/admin/user'] = detail()
    expect(button(await openMallory(), 'Recovery code')).toBeUndefined()
  })
})
