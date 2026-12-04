/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { api } from '../lib/api.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { buttonIn, mountTopSheet, unmountAll } from '../components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import UserDetail from './admin/UserDetail.solid.tsx'

vi.mock('../lib/api.ts', () => ({ api: vi.fn() }))
const request = vi.mocked(api)
const roots: TestRoot[] = []
const settle = () => interactAsync(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
function deferred() {
  let resolve!: (value: unknown) => void
  const promise = new Promise((done) => {
    resolve = done
  })
  return { promise, resolve }
}

const record = (id: string, name: string) => ({ user: { id, name }, data_view: false })

beforeEach(() => {
  request.mockReset()
  useStore.setState({ user: { id: 'fixture-admin', admin: true } })
})
afterEach(() => {
  unmountAll(roots)
  useUI.getState().closeAll()
  useStore.setState({ user: null })
  document.body.replaceChildren()
})

function openFirst() {
  const [id, setId] = createSignal('first')
  const host = document.body.appendChild(document.createElement('div'))
  const root = mountRoot(host)
  roots.push(root)
  interact(() =>
    root.render(() => (
      <>
        <button onClick={() => setId('second')}>Open second user</button>
        <UserDetail id={id()} viewerOwner={false} close={() => {}} onChanged={() => {}} />
      </>
    )),
  )
  const switchUser = () => interact(() => requiredTestValue(buttonIn(host, 'Open second user')).click())
  return { host, switchUser }
}

it('keeps the second user visible when the first user’s response arrives late', async () => {
  const first = deferred()
  request.mockReturnValueOnce(first.promise).mockResolvedValueOnce(record('second', 'Second member'))
  const { host, switchUser } = openFirst()
  expect(host.textContent).toContain('Loading…')
  switchUser()
  await settle()
  first.resolve(record('first', 'First member'))
  await settle()
  expect(host.querySelector('h3')?.textContent).toBe('Second member')
  expect(host.textContent).not.toContain('First member')
})

it('discards the old actions immediately and sends the ID of the user on screen', async () => {
  const second = deferred()
  request
    .mockResolvedValueOnce(record('first', 'First member'))
    .mockReturnValueOnce(second.promise)
    .mockResolvedValue({ ok: true })
  const { host, switchUser } = openFirst()
  await settle()
  interact(() => requiredTestValue(buttonIn(host, 'Disable account')).click())
  const staleConfirm = mountTopSheet(roots)

  switchUser()
  const wasLoading = host.textContent?.includes('Loading…')
  // Even a confirmation callback retained by an outgoing sheet cannot disable the old account.
  await interactAsync(() => requiredTestValue(buttonIn(staleConfirm, 'Disable')).click())
  second.resolve(record('second', 'Second member'))
  await settle()
  interact(() => requiredTestValue(buttonIn(host, 'Disable account')).click())
  const confirm = mountTopSheet(roots)
  await interactAsync(() => requiredTestValue(buttonIn(confirm, 'Disable')).click())
  await settle()
  expect(request.mock.calls.filter(([, options]) => options?.method === 'POST')).toEqual([
    ['/api/admin/user/disable', { method: 'POST', body: '{"id":"second","disabled":true}' }],
  ])
  expect(wasLoading).toBe(true)
  expect(confirm.querySelector('h3')?.textContent).toBe('Disable Second member?')
})

it('contains a rendering error in the sheet and leaves the page usable', async () => {
  // The old-data fixture in Admin.solid.test covers malformed workouts that should be skipped.
  // This fixture forces an unrelated render error after opening a detail without a route boundary.
  request
    .mockResolvedValueOnce({
      ...record('first', 'First member'),
      roles: { staff: [], memberOf: null },
    })
    .mockResolvedValueOnce(record('second', 'Second member'))
  const { host, switchUser } = openFirst()
  await settle()
  expect(host.textContent).toContain('Failed to load')
  switchUser()
  await settle()
  expect(host.querySelector('h3')?.textContent).toBe('Second member')
})
