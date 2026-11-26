/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

/* The sheet a sign-out shows when the server is missing something names the photos and videos
   that have not reached it, offers the backup that carries them, and its "Try again" sends them
   too. */
const mocks = vi.hoisted(() => ({
  sync: { status: 'offline', lastError: { status: 0, code: 'network' } } as Partial<
    import('../store/useStore.ts').SyncInfo
  >,
  syncNow: null as
    | null
    | import('vite-plus/test').Mock<() => Promise<Partial<import('../store/useStore.ts').SyncInfo>>>,
  signOut: null as null | import('vite-plus/test').Mock<() => Promise<{ owed: boolean; count: number; media: number }>>,
  syncMedia: null as null | import('vite-plus/test').Mock<() => Promise<void>>,
}))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({ sync: mocks.sync, syncNow: mocks.syncNow, signOut: mocks.signOut, config: null })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  useStore.select = (selector: (state: ReturnType<typeof snap>) => unknown) => () => selector(snap())
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: vi.fn(), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../lib/media-sync.ts', () => ({
  syncMedia: (...a: Parameters<NonNullable<typeof mocks.syncMedia>>) => requiredTestValue(mocks.syncMedia)(...a),
}))
vi.mock('../lib/api.ts', () => ({ passkeyLogin: vi.fn(), webauthnOK: () => true }))
vi.mock('../sheets.tsx', () => ({ askAddDeviceData: vi.fn() }))

const { default: OwedSheet } = await import('./OwedSheet.solid.tsx')

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  mocks.sync = { status: 'offline', lastError: { status: 0, code: 'network' } }
  mocks.syncNow = vi.fn(async () => mocks.sync)
  mocks.syncMedia = vi.fn(async () => {})
  mocks.signOut = vi.fn(async () => ({ owed: true, count: 0, media: 1 }))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(text))

describe('OwedSheet with photos and videos waiting', () => {
  it('names them, and exports the backup that carries them', () => {
    const zip = vi.fn(),
      json = vi.fn()
    void interact(() =>
      root.render(() => (
        <OwedSheet
          kind="signout"
          count={0}
          media={2}
          exportBackup={json}
          exportBackupZip={zip}
          done={vi.fn()}
          close={vi.fn()}
          signIn={vi.fn()}
        />
      )),
    )
    expect(host.textContent).toContain('2 photos or videos have not reached your server yet.')
    expect(host.textContent).not.toContain('Some changes on this device')
    interact(() => {
      requiredTestValue(button('Export with photos & videos (.zip)')).click()
    })
    expect(zip).toHaveBeenCalledTimes(1)
    expect(json).not.toHaveBeenCalled()
  })

  it('names the changes and the media when both are waiting', () => {
    void interact(() =>
      root.render(() => (
        <OwedSheet
          kind="signout"
          count={3}
          media={1}
          exportBackup={vi.fn()}
          exportBackupZip={vi.fn()}
          done={vi.fn()}
          close={vi.fn()}
          signIn={vi.fn()}
        />
      )),
    )
    expect(host.textContent).toContain('Not on your server yet')
    expect(host.textContent).toContain('1 photo or video has not reached your server yet.')
  })

  // QA, v1.3.9: "1 photos or videos have not reached your server yet."
  it('one file is named in the singular', () => {
    void interact(() =>
      root.render(() => (
        <OwedSheet
          kind="signout"
          count={0}
          media={1}
          exportBackup={vi.fn()}
          exportBackupZip={vi.fn()}
          done={vi.fn()}
          close={vi.fn()}
          signIn={vi.fn()}
        />
      )),
    )
    expect(host.textContent).toContain('1 photo or video has not reached your server yet.')
    expect(host.textContent).not.toContain('1 photos')
  })

  it('Try again sends them too — the refused ones included — and the sheet follows the new count', async () => {
    void interact(() =>
      root.render(() => (
        <OwedSheet
          kind="signout"
          count={0}
          media={1}
          exportBackup={vi.fn()}
          exportBackupZip={vi.fn()}
          done={vi.fn()}
          close={vi.fn()}
          signIn={vi.fn()}
        />
      )),
    )
    mocks.signOut = vi.fn(async () => ({ owed: true, count: 0, media: 1 }))
    mocks.sync = { status: 'pending' }
    await interactAsync(async () => {
      requiredTestValue(button('Try again')).click()
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(mocks.syncMedia).toHaveBeenCalledWith({ force: true, retryRejected: true })
    expect(mocks.signOut).toHaveBeenCalled()
  })

  it('without media, it is the sheet it always was', () => {
    const json = vi.fn()
    void interact(() =>
      root.render(() => (
        <OwedSheet kind="signout" count={2} exportBackup={json} done={vi.fn()} close={vi.fn()} signIn={vi.fn()} />
      )),
    )
    expect(host.textContent).not.toContain('photos or videos')
    interact(() => {
      requiredTestValue(button('Export backup (JSON)')).click()
    })
    expect(json).toHaveBeenCalled()
  })

  it('refused browser with photos or videos waiting: Sign in again, and the backup that carries them', () => {
    mocks.sync = { status: 'auth', auth: true, lastError: { status: 401, code: 'auth' } }
    void interact(() =>
      root.render(() => (
        <OwedSheet
          kind="signout"
          count={null}
          media={1}
          exportBackup={vi.fn()}
          exportBackupZip={vi.fn()}
          done={vi.fn()}
          close={vi.fn()}
          signIn={vi.fn()}
        />
      )),
    )
    expect(host.textContent).toContain('Some changes on this device have not reached your server.')
    expect(host.textContent).toContain('1 photo or video has not reached your server yet.')
    expect(host.textContent).toContain('Sign in again, or export a backup first.')
    expect(host.textContent).not.toContain('Try again')
    expect(button('Sign in with passkey')).toBeTruthy()
    expect(button('Export with photos & videos (.zip)')).toBeTruthy()
  })
})
