/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Data & backup → WebDAV backup (#582): connecting tries the folder before keeping
// anything, keeps the password out of the settings, and the connected sheet backs up and restores.
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }))
vi.mock('./backup-restore.ts', () => ({
  confirmBackupImport: (...a: Parameters<NonNullable<typeof mocks.confirm>>) => mocks.confirm(...a),
}))

import { WebDavSheet } from './sheets/WebDavSheet.solid.tsx'
import { loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { sheetNode, typeInto as typeField } from './sheets/top-sheet.test-util.ts'

beforeAll(loadSolidSheets)
const { useUI } = await import('../store/useUI.ts')
const { useStore } = await import('../store/useStore.ts')
const { loadConfig, saveConfig, basicAuth, CONFIG_KEY } = await import('../lib/webdav.ts')
const { setPassword } = await import('../lib/webdav-run.ts')

let root: TestRoot, host: HTMLElementTagNameMap['div'], files: Map<string, string>
const typeInto = (input: HTMLElement | null, v: string) => interact(() => typeField(input, v))
const btn = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const flush = async () => {
  for (let i = 0; i < 8; i++)
    await interactAsync(async () => {
      await Promise.resolve()
    })
}

beforeEach(() => {
  localStorage.clear()
  mocks.confirm.mockClear()
  files = new Map()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: RequestInfo | URL, init: RequestInit = {}) => {
      const { method, body } = init
      const headers = new Headers(init.headers)
      const ok = headers.get('Authorization') === basicAuth('me', 'app-pw')
      const res = (status: number, text = '') => new Response(text, { status })
      if (!ok) return res(401)
      const address = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url
      const name = decodeURIComponent(address.split('/').pop() ?? '')
      if (method === 'PUT') {
        if (typeof body !== 'string') throw new Error('Expected backup text')
        files.set(name, body)
        return res(201)
      }
      if (method === 'GET') return files.has(name) ? res(200, files.get(name)) : res(404)
      return res(204)
    }),
  )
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
  interact(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

describe('WebDAV backup sheet', () => {
  it('a wrong password is said and nothing is kept', async () => {
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
    typeInto(host.querySelector<HTMLElement>('#dav-url'), 'dav.example.com/me/openGym')
    typeInto(host.querySelector<HTMLElement>('#dav-user'), 'me')
    typeInto(host.querySelector<HTMLElement>('#dav-pass'), 'nope')
    interact(() => requiredTestValue(btn('Connect')).click())
    // On a busy CI runner the refusal can land after one flush, so wait for it.
    await vi.waitFor(
      () =>
        expect(host.querySelector<HTMLElement>('[role="alert"]')?.textContent).toMatch(
          /did not take that name and password/,
        ),
      { timeout: 3000 },
    )
    expect(loadConfig()).toBeNull()
  })
  it('connects, backs up at once, and keeps the password out of the settings', async () => {
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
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
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
    interact(() => requiredTestValue(btn('Restore from a backup')).click())
    await vi.waitFor(() => expect(useUI.getState().sheets.length).toBe(1), { timeout: 3000 })
    const h2 = document.createElement('div')
    document.body.appendChild(h2)
    const r2 = mountRoot(h2)
    interact(() => r2.render(sheetNode(requiredTestValue(useUI.getState().sheets.at(-1)))))
    expect(h2.textContent).toContain('2026-11-05')
    expect(h2.textContent).toContain('3 workouts')
    interact(() => $(h2, '.lrow.tap').click())
    await vi.waitFor(() => expect(mocks.confirm).toHaveBeenCalled(), { timeout: 3000 })
    expect(mocks.confirm).toHaveBeenCalled()
    expect(mocks.confirm.mock.calls[0][0].state).toMatchObject({ unit: 'kg' })
    interact(() => r2.unmount())
    h2.remove()
  })
  it('connecting binds the folder to the account that set it up', async () => {
    useStore.setState({ user: { id: 'olga' } })
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
    typeInto(host.querySelector<HTMLElement>('#dav-url'), 'dav.example.com/me/openGym')
    typeInto(host.querySelector<HTMLElement>('#dav-user'), 'me')
    typeInto(host.querySelector<HTMLElement>('#dav-pass'), 'app-pw')
    interact(() => requiredTestValue(btn('Connect')).click())
    await vi.waitFor(() => expect(loadConfig()).toMatchObject({ owner: 'u:olga' }), { timeout: 3000 })
    await vi.waitFor(() => expect(loadConfig()?.lastOk).toBeTruthy())
    await flush()
    useStore.setState({ user: null })
  })
  it('drops a restore listing that arrives after the account changes', async () => {
    useStore.setState({ user: { id: 'olga' } })
    saveConfig({ url: 'https://dav.example.com/me/openGym/', user: 'me', daily: true, owner: 'u:olga' })
    await setPassword('app-pw')
    let resolve!: (response: Response) => void
    const reply = new Promise<Response>((done) => (resolve = done))
    vi.mocked(fetch).mockReturnValueOnce(reply)
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
    interact(() => requiredTestValue(btn('Restore from a backup')).click())
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce())
    interact(() => useStore.setState({ user: { id: 'boris' } }))
    resolve(
      new Response(
        JSON.stringify({
          backups: [{ name: 'opengym-backup-2026-11-05.json', at: 1, workouts: 3 }],
        }),
      ),
    )
    await flush()
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('a backup still going when the account changes is not reported to the next one, nor kept as its status', async () => {
    useStore.setState({ user: { id: 'olga' } })
    saveConfig({ url: 'https://dav.example.com/me/openGym/', user: 'me', daily: true, owner: 'u:olga' })
    await setPassword('app-pw')
    const real = vi.mocked(fetch).getMockImplementation()
    let release!: () => void
    const held = new Promise<void>((done) => (release = done))
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      await held
      return requiredTestValue(real)(url, init)
    })
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
    interact(() => requiredTestValue(btn('Back up now')).click())
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    interact(() => useStore.setState({ user: { id: 'boris' } }))
    release()
    await flush()
    expect(useUI.getState().toastMsg).toBe('')
    expect(loadConfig()?.lastOk).toBeFalsy()
    expect(loadConfig()?.last).toBeFalsy()
    useStore.setState({ user: null })
  })

  it('the change-password form closes, with what was typed, when the account changes', async () => {
    useStore.setState({ user: { id: 'olga' } })
    saveConfig({ url: 'https://dav.example.com/me/openGym/', user: 'me', daily: true, owner: 'u:olga' })
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
    interact(() => requiredTestValue(btn('Change server or password')).click())
    const box = document.createElement('div')
    document.body.appendChild(box)
    const sheetRoot = mountRoot(box)
    interact(() => sheetRoot.render(sheetNode(requiredTestValue(useUI.getState().sheets.at(-1)))))
    typeInto(box.querySelector<HTMLElement>('#dav-pass'), 'typed-secret')
    expect(useUI.getState().sheets).toHaveLength(1)
    interact(() => useStore.setState({ user: { id: 'boris' } }))
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(box.querySelector('#dav-pass')).toBeNull()
    interact(() => sheetRoot.unmount())
    box.remove()
    useStore.setState({ user: null })
  })

  it('another account on this device: paused, nothing shown or uploaded, only Disconnect', async () => {
    saveConfig({ url: 'https://dav.example.com/olga/openGym/', user: 'olga', daily: true, lastOk: 1, owner: 'u:olga' })
    await setPassword('app-pw')
    useStore.setState({ user: { id: 'boris' } })
    interact(() => root.render(() => <WebDavSheet close={() => {}} />))
    await flush()
    expect(host.textContent).toContain('This backup belongs to another account')
    expect(host.textContent).not.toContain('Back up now')
    expect(host.textContent).not.toContain('Restore from a backup')
    expect(host.textContent).not.toContain('dav.example.com')
    expect(globalThis.fetch).not.toHaveBeenCalled()
    interact(() => requiredTestValue(btn('Disconnect')).click())
    interact(() => root.render(sheetNode(requiredTestValue(useUI.getState().sheets.at(-1)))))
    expect(host.querySelector('h3')?.textContent).toBe('Disconnect WebDAV?')
    useStore.setState({ user: null })
  })
})
