import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → Data & backup → WebDAV backup (#582): connecting tries the folder before keeping
// anything, keeps the password out of the settings, and the connected sheet backs up and restores.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), sheets: [] }))
vi.mock('./backup-restore.ts', () => ({ confirmBackupImport: (...a: Parameters<NonNullable<typeof mocks.confirm>>) => mocks.confirm(...a) }))

const { WebDavSheet } = await import('./WebDavBackup.tsx')
const { useUI } = await import('../store/useUI.ts')
const { useStore } = await import('../store/useStore.ts')
const { loadConfig, saveConfig, basicAuth, CONFIG_KEY } = await import('../lib/webdav.ts')
const { setPassword } = await import('../lib/webdav-run.ts')

let root: TestRoot, host: HTMLElementTagNameMap['div'], files: Map<string, string>
const typeInto = (input: HTMLElement|null, v: string) =>
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, v)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })
const btn = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const flush = async () => {
  for (let i = 0; i < 8; i++)
    await interactAsync(async () => {
      await Promise.resolve()
    })
}

beforeEach(() => {
  localStorage.clear()
  files = new Map()
  globalThis["fetch"] = vi.fn(async (url: RequestInfo | URL, init: RequestInit = {}) => {
    const { method, body } = init
    const headers = new Headers(init.headers)
    const ok = headers.get('Authorization') === basicAuth('me', 'app-pw')
    const res = (status: number, text = '') => new Response(text, { status })
    if (!ok) return res(401)
    const name = decodeURIComponent(String(url).split('/').pop()!)
    if (method === 'PUT') {
      files.set(name, String(body))
      return res(201)
    }
    if (method === 'GET') return files.has(name) ? res(200, files.get(name)) : res(404)
    return res(204)
  })
  useStore.setState({
    ready: true,
    user: null,
    S: { ...useStore.getState().S, workouts: [{ id: 'w1', d: '2026-11-01', entries: [] }], routines: [] },
  })
  useUI.setState({ sheets: [], toastMsg: '' })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

describe('WebDAV backup sheet', () => {
  it('a wrong password is said and nothing is kept', async () => {
    void interact(() => root.render(<WebDavSheet close={() => {}} />))
    typeInto(host.querySelector<HTMLElement>('#dav-url'), 'dav.example.com/me/openGym')
    typeInto(host.querySelector<HTMLElement>('#dav-user'), 'me')
    typeInto(host.querySelector<HTMLElement>('#dav-pass'), 'nope')
    interact(() => requiredTestValue(btn('Connect')).click())
    // On a busy CI runner the refusal can land after one flush, so wait for it.
    await vi.waitFor(
      () => expect(host.querySelector<HTMLElement>('[role="alert"]')?.textContent).toMatch(/did not take that name and password/),
      { timeout: 3000 },
    )
    expect(loadConfig()).toBeNull()
  })
  it('connects, backs up at once, and keeps the password out of the settings', async () => {
    void interact(() => root.render(<WebDavSheet close={() => {}} />))
    typeInto(host.querySelector<HTMLElement>('#dav-url'), 'dav.example.com/me/openGym')
    typeInto(host.querySelector<HTMLElement>('#dav-user'), 'me')
    typeInto(host.querySelector<HTMLElement>('#dav-pass'), 'app-pw')
    interact(() => requiredTestValue(btn('Connect')).click())
    await vi.waitFor(() => expect(loadConfig()).toBeTruthy(), { timeout: 3000 })
    await vi.waitFor(() => expect(files.size).toBeGreaterThan(1), { timeout: 3000 })
    await flush()
    expect(loadConfig()).toMatchObject({ url: 'https://dav.example.com/me/openGym/', user: 'me', daily: true })
    expect(localStorage.getItem(CONFIG_KEY)).not.toContain('app-pw')
    expect([...files.keys()].some((n) => /^opengym-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n))).toBe(true)
    expect(host.textContent).toContain('Back up now')
  })
  it('restore lists the folder’s backups and hands the chosen one to the import', async () => {
    saveConfig({ url: 'https://dav.example.com/me/openGym/', user: 'me', daily: true, lastOk: Date.now() })
    await setPassword('app-pw')
    files.set(
      'opengym-backups.json',
      JSON.stringify({ backups: [{ name: 'opengym-backup-2026-11-05.json', at: 1, workouts: 3 }] }),
    )
    files.set('opengym-backup-2026-11-05.json', JSON.stringify({ workouts: [], routines: [], unit: 'kg' }))
    void interact(() => root.render(<WebDavSheet close={() => {}} />))
    interact(() => requiredTestValue(btn('Restore from a backup')).click())
    await vi.waitFor(() => expect(useUI.getState().sheets.length).toBe(1), { timeout: 3000 })
    const sheet = useUI.getState().sheets.at(-1)
    const h2 = document.createElement('div')
    document.body.appendChild(h2)
    const r2 = mountRoot(h2)
    interact(() => r2.render(requiredTestValue(sheet).render(() => {})))
    expect(h2.textContent).toContain('2026-11-05')
    expect(h2.textContent).toContain('3 workouts')
    void interact(() => $(h2, '.lrow.tap').click())
    await vi.waitFor(() => expect(mocks.confirm).toHaveBeenCalled(), { timeout: 3000 })
    expect(mocks.confirm).toHaveBeenCalled()
    expect(mocks.confirm.mock.calls[0][0].state).toMatchObject({ unit: 'kg' })
    interact(() => r2.unmount())
    h2.remove()
  })
  it('connecting binds the folder to the account that set it up', async () => {
    useStore.setState({ user: { id: 'olga' } })
    void interact(() => root.render(<WebDavSheet close={() => {}} />))
    typeInto(host.querySelector<HTMLElement>('#dav-url'), 'dav.example.com/me/openGym')
    typeInto(host.querySelector<HTMLElement>('#dav-user'), 'me')
    typeInto(host.querySelector<HTMLElement>('#dav-pass'), 'app-pw')
    interact(() => requiredTestValue(btn('Connect')).click())
    await vi.waitFor(() => expect(loadConfig()).toMatchObject({ owner: 'u:olga' }), { timeout: 3000 })
    await flush()
    useStore.setState({ user: null })
  })
  it('another account on this device: paused, nothing shown or uploaded, only Disconnect', async () => {
    saveConfig({ url: 'https://dav.example.com/olga/openGym/', user: 'olga', daily: true, lastOk: 1, owner: 'u:olga' })
    await setPassword('app-pw')
    useStore.setState({ user: { id: 'boris' } })
    void interact(() => root.render(<WebDavSheet close={() => {}} />))
    await flush()
    expect(host.textContent).toContain('This backup belongs to another account')
    expect(host.textContent).not.toContain('Back up now')
    expect(host.textContent).not.toContain('Restore from a backup')
    expect(host.textContent).not.toContain('dav.example.com')
    expect(globalThis.fetch).not.toHaveBeenCalled()
    interact(() => requiredTestValue(btn('Disconnect')).click())
    const confirm = useUI.getState().sheets.at(-1)
    expect(confirm).toBeTruthy()
    useStore.setState({ user: null })
  })
})
