/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot } from '../test-mount.ts'

/* When Disconnect, Sign out or Sign out everywhere fails, the toast says what that action was and
   what still stands: "Sign out everywhere" was the only wording, whichever one had failed. */
const mocks = vi.hoisted(() => ({
  toast: null as null | import('vite-plus/test').Mock<(...args: unknown[]) => unknown>,
  signOut: null as null | import('vite-plus/test').Mock<() => Promise<never>>,
  signOutAll: null as null | import('vite-plus/test').Mock<() => Promise<never>>,
}))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({
    sync: null,
    config: null,
    syncNow: async () => null,
    signOut: (...a: Parameters<NonNullable<typeof mocks.signOut>>) => requiredTestValue(mocks.signOut)(...a),
    signOutAll: (...a: Parameters<NonNullable<typeof mocks.signOutAll>>) => requiredTestValue(mocks.signOutAll)(...a),
  })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  useStore.select = (selector: (state: ReturnType<typeof snap>) => unknown) => () => selector(snap())
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: (m: unknown) => requiredTestValue(mocks.toast)(m), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../lib/media-sync.ts', () => ({ syncMedia: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ passkeyLogin: vi.fn(), webauthnOK: () => true }))
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: vi.fn() }))

const { leaveServer } = await import('./account/server-leave.ts')
const { default: OwedSheet } = await import('./OwedSheet.solid.tsx')

const fail = () =>
  vi.fn(async () => {
    throw new Error('boom')
  })
beforeEach(() => {
  mocks.toast = vi.fn()
  mocks.signOut = fail()
  mocks.signOutAll = fail()
})

describe('leaving the server, when it fails', () => {
  it.each<['signout' | 'everywhere', 'signOut' | 'signOutAll', ...string[]]>([
    ['signout', 'signOut', 'Couldn’t sign out. You’re still signed in.'],
    ['everywhere', 'signOutAll', 'Couldn’t sign out everywhere. You’re still signed in.'],
  ])('%s says its own words and leaves the screen where it is', async (kind, method, line) => {
    const done = vi.fn()
    await leaveServer(kind, { exportBackup: vi.fn(), exportBackupZip: vi.fn(), done })
    expect(mocks[method]).toHaveBeenCalledTimes(1)
    expect(mocks.toast).toHaveBeenCalledTimes(1)
    expect(mocks.toast).toHaveBeenCalledWith(line)
    expect(done).not.toHaveBeenCalled()
  })
})

describe('the sheet that offers going ahead anyway, when that fails', () => {
  it.each<['signout' | 'everywhere', 'signOut' | 'signOutAll', ...string[]]>([
    ['signout', 'signOut', 'Sign out anyway', 'Couldn’t sign out. You’re still signed in.'],
  ])('%s says its own words', async (kind, method, label, line) => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    interact(() =>
      root.render(() => (
        <OwedSheet
          kind={kind}
          count={2}
          exportBackup={vi.fn()}
          exportBackupZip={vi.fn()}
          done={vi.fn()}
          close={vi.fn()}
          signIn={vi.fn()}
        />
      )),
    )
    const btn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes(label))
    await interactAsync(async () => {
      requiredTestValue(btn).click()
    })
    expect(mocks[method]).toHaveBeenCalledWith({ force: true })
    expect(mocks.toast).toHaveBeenCalledWith(line)
    interact(() => root.unmount())
    host.remove()
  })
})
