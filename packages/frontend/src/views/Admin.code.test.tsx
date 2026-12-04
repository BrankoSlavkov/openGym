// @vitest-environment happy-dom
// Reset and recovery codes are shown once. Creating one takes effect on the server at once (a reset
// stops the old password, both sign the person out), so closing their sheet while the reply is on
// its way must not lose the code. Another account signing in meanwhile must never see it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { api } from '../lib/api.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import Modals from '../components/Modals.tsx'
import { openSheet } from '../shell/open-sheet.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import UserDetail from './admin/UserDetail.tsx'

vi.mock('../lib/api.ts', () => ({ api: vi.fn() }))
const request = vi.mocked(api)
const settle = () => interactAsync(() => vi.advanceTimersByTimeAsync(1))

let host: HTMLDivElement, root: TestRoot
let answer: (value: unknown) => void
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  request.mockReset()
  request.mockImplementation((path: string) =>
    String(path).startsWith('/api/admin/user?')
      ? Promise.resolve({
          user: { id: 'u_anna', name: 'Anna', email: 'anna@example.test', password: true },
          data_view: false,
        })
      : new Promise((resolve) => (answer = resolve)),
  )
  useUI.setState({ sheets: [] })
  useStore.setState({ user: { id: 'admin_one', admin: true } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(() => <Modals />))
})
afterEach(async () => {
  interact(() => useUI.setState({ sheets: [] }))
  interact(() => root.unmount())
  host.remove()
  useStore.setState({ user: null })
  // The modal's delayed scroll restore still needs the window after the sheet closes.
  await interactAsync(() => vi.runOnlyPendingTimersAsync())
  vi.useRealTimers()
})

const press = (label: string) => {
  const found = [...host.querySelectorAll('button')].filter((b) => b.textContent.trim() === label)
  expect(found, label).not.toHaveLength(0)
  interact(() => found[found.length - 1]!.click())
}

describe.each([
  ['Reset password', 'Create reset code', '/api/admin/user/password-reset', 'Reset code for Anna'],
  ['Recovery code', 'Create recovery code', '/api/admin/user/recovery', 'Anna'],
])('%s', (button, confirm, path, shows) => {
  const askForCode = async () => {
    const sheet = openSheet((close) => (
      <UserDetail id="u_anna" viewerOwner={false} onChanged={() => {}} close={close} />
    ))
    await settle()
    press(button)
    press(confirm)
    await settle()
    expect(request).toHaveBeenCalledWith(path, expect.objectContaining({ body: JSON.stringify({ id: 'u_anna' }) }))
    return sheet
  }
  const reply = async () => {
    answer({ name: 'Anna', code: 'MADE-UP-CODE', expires: Date.now() + 86400000 })
    await settle()
    await settle()
  }

  it('shows the code', async () => {
    await askForCode()
    await reply()
    expect(host.textContent).toContain('MADE-UP-CODE')
    expect(host.textContent).toContain(shows)
  })

  it('still shows the code when the person’s sheet was closed before the reply', async () => {
    const sheet = await askForCode()
    interact(() => sheet.close())
    await settle()
    expect(useUI.getState().sheets).toHaveLength(0)
    await reply()
    expect(host.textContent).toContain('MADE-UP-CODE')
    expect(host.textContent).toContain(shows)
    expect(useUI.getState().sheets.at(-1)?.locked).toBe(true)
  })

  it('never shows the code to another account that signed in meanwhile', async () => {
    const sheet = await askForCode()
    interact(() => sheet.close())
    interact(() => useStore.setState({ user: { id: 'admin_two', admin: true } }))
    await reply()
    expect(host.textContent).not.toContain('MADE-UP-CODE')
  })
})
