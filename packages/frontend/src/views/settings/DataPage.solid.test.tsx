/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
/* Settings → Data with photos and videos (was Settings.media.test.tsx, React): the JSON export says it
   leaves them out, the zip export carries them, Import takes either, and "Reset everything" takes the
   files too — on the server once the empty state is there, and on this device except what a stash
   still refers to. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { menuItemsOf } from '../../lib/menu-items.ts'
import { requiredTestValue } from '../../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'
import { createMediaStore, memoryBackend, _setMediaStore } from '../../lib/media-store.ts'
import { _resetMediaOwed } from '../../lib/media-owed.ts'
import { readZip, zipStore } from '../../lib/zip.ts'
import { sha256Hex } from '../../lib/sha256.ts'
import { jpeg } from '../../lib/media-samples.test-util.ts'
import type { ImportConflict, ProfileState } from '../../store/useStore.ts'

const mocks = vi.hoisted(() => ({
  menuSheet: vi.fn(),
  confirmSheet: vi.fn(),
  api: vi.fn((_path: string, _options?: { method?: string; body?: string }) => Promise.resolve({ ok: true })),
  forget: vi.fn(async (): Promise<void> => {}),
}))
vi.mock('../../lib/api.ts', async (real) => ({
  ...(await real<typeof import('../../lib/api.ts')>()),
  api: (...a: Parameters<typeof mocks.api>) => mocks.api(...a),
}))
vi.mock('../../components/sheets/ConfirmSheet.solid.tsx', () => ({
  confirmSheet: (...a: unknown[]) => mocks.confirmSheet(...a),
}))
vi.mock('../../components/sheets/solid-sheets-lazy.ts', () => ({
  withSolidSheets: (run: (m: unknown) => void) => run({ menuSheet: mocks.menuSheet, confirmSheet: mocks.confirmSheet }),
  reportSheet: vi.fn(),
  csvExportSheet: vi.fn(),
  deleteWorkoutsSheet: vi.fn(),
}))
vi.mock('../../data/settings.solid.ts', () => ({ forgetCoachData: () => mocks.forget() }))

const { useStore } = await import('../../store/useStore.ts')
const { useUI } = await import('../../store/useUI.ts')
const { default: DataPage } = await import('./DataPage.solid.tsx')

const PHOTO = jpeg()
let HASH: string, media: ReturnType<typeof createMediaStore>, host: HTMLDivElement, root: TestRoot
let toast: ReturnType<typeof vi.fn<(msg: string) => void>>, stashed: Set<string>, conflict: ImportConflict | null
const store = {
  importBackup: vi.fn(),
  resetEverything: vi.fn(),
  pushState: vi.fn(async () => {}),
}
const settle = async () => {
  for (let i = 0; i < 8; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}
// For what goes through a dynamic import and a few awaits of file reads: a busy test run can take
// longer than a fixed number of ticks.
const until = async (cond: () => unknown, ms = 4000) => {
  const end = Date.now() + ms
  while (!(await cond()) && Date.now() < end)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 10))
    })
}
const row = (text: string) => [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes(text))
const stateWithPhoto = (): ProfileState => ({
  ...useStore.getInitialState().S,
  unit: 'kg',
  workouts: [],
  routines: [],
  customEx: [
    {
      id: 'c1',
      n: 'Sandbag carry',
      bp: 'back',
      custom: true,
      media: { kind: 'image', hash: HASH, mime: 'image/jpeg', size: PHOTO.length, width: 640, height: 480, at: 1 },
    },
  ],
})
const signIn = (config: unknown, sync: { status: string; offline?: boolean } = { status: 'ok' }) =>
  useStore.setState({ user: { id: 'u1', name: 'Ana' }, config: config as never, sync: sync as never })

beforeEach(async () => {
  HASH = await sha256Hex(PHOTO)
  media = createMediaStore(memoryBackend())
  _setMediaStore(media)
  stashed = new Set()
  conflict = null
  toast = vi.fn<(msg: string) => void>()
  for (const f of [
    store.importBackup,
    store.resetEverything,
    store.pushState,
    mocks.menuSheet,
    mocks.confirmSheet,
    mocks.api,
    mocks.forget,
  ])
    f.mockClear()
  useUI.setState({ sheets: [], toast })
  useStore.setState({
    S: stateWithPhoto(),
    user: null,
    config: null,
    sync: { status: 'ok' } as never,
    ...store,
    importConflict: async () => conflict,
    stashedMediaHashes: async () => stashed,
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  _setMediaStore(null)
  useStore.setState({ user: null })
})
const mount = async () => {
  interact(() => root.render(() => <DataPage />))
  await settle()
}
const fileInput = () => requiredTestValue(host.querySelector<HTMLInputElement>('input[type="file"][accept^=".json"]'))
const pick = (file: File) => {
  const input = fileInput()
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  interact(() => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
const confirmReset = () => {
  interact(() => requiredTestValue(row('Reset everything')).click())
  interact(() => mocks.confirmSheet.mock.calls[0][0].onConfirm())
}

describe('Settings → Data: photos and videos', () => {
  it('the JSON export says it leaves them out, the zip row and the Photos & videos row appear', async () => {
    await mount()
    expect(requiredTestValue(row('Export backup (JSON)')).textContent).toContain('Without photos and videos')
    expect(row('Export with photos & videos (.zip)')).toBeTruthy()
    expect(requiredTestValue(row('Photos & videos')).textContent).toContain('Kept on this device only')
    expect(host.querySelector('input[type="file"][accept=".json,.zip,application/json,application/zip"]')).toBeTruthy()
  })

  // QA, v1.3.9: a paired phone started in airplane mode has no config yet (it is never cached),
  // and the row called its photos "Kept on this device only" — the guest's sentence.
  it("signed in with the server's config not known yet (an offline start): waiting to upload, not kept here only", async () => {
    _resetMediaOwed()
    await media.put(HASH, new Blob([PHOTO]), { mime: 'image/jpeg', pending: true })
    signIn(null, { status: 'offline', offline: true })
    await mount()
    await until(() => row('Photos & videos')?.textContent.includes('1 waiting to upload'))
    expect(requiredTestValue(row('Photos & videos')).textContent).not.toContain('Kept on this device only')
    expect(requiredTestValue(row('Photos & videos')).textContent).toContain('1 waiting to upload')
  })

  it('signed in to a server that stores no photos or videos: kept on this device only', async () => {
    signIn({ invite_only: false })
    await mount()
    expect(requiredTestValue(row('Photos & videos')).textContent).toContain('Kept on this device only')
  })

  it('without any, none of that shows', async () => {
    useStore.setState({ S: { ...stateWithPhoto(), customEx: [] } })
    await mount()
    expect(requiredTestValue(row('Export backup (JSON)')).textContent).not.toContain('Without photos')
    expect(row('Export with photos & videos')).toBeUndefined()
    expect(row('Photos & videos')).toBeUndefined()
  })

  it('the zip export carries the state and the photo under its hash', async () => {
    await media.put(HASH, new Blob([PHOTO]), { mime: 'image/jpeg', pending: false })
    let blob: Blob | null = null
    const created = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob
      return 'blob:zip'
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      await mount()
      interact(() => requiredTestValue(row('Export with photos & videos (.zip)')).click())
      await until(() => created.mock.calls.length > 0)
      expect(created).toHaveBeenCalled()
      const names = (await readZip(requiredTestValue(blob))).map((e) => e.name)
      expect(names).toEqual(['opengym-backup.json', `media/${HASH}.jpg`, 'README.txt'])
      expect(toast).toHaveBeenCalledWith('Backup exported')
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('the zip export names one file it could not include in the singular', async () => {
    const created = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:zip')
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      await mount() // the photo is not on this device, and a guest has nowhere to fetch it from
      interact(() => requiredTestValue(row('Export with photos & videos (.zip)')).click())
      await until(() => created.mock.calls.length > 0)
      expect(toast).toHaveBeenCalledWith('1 file could not be included')
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('importing a zip keeps its photo as pending, once confirmed', async () => {
    const zip = await zipStore([
      { name: 'opengym-backup.json', blob: new Blob([JSON.stringify(stateWithPhoto())]) },
      { name: `media/${HASH}.jpg`, blob: new Blob([PHOTO]) },
    ])
    await mount()
    pick(new File([zip], 'backup.zip'))
    await until(() => mocks.confirmSheet.mock.calls.length > 0)
    expect(mocks.confirmSheet).toHaveBeenCalledTimes(1)
    expect(mocks.confirmSheet.mock.calls[0][0]).toMatchObject({
      title: 'Import backup?',
      message: 'This replaces all current data with the backup file.',
      confirmText: 'Import',
      danger: true,
    })
    expect(await media.has(HASH)).toBe(false) // nothing before the confirm
    await interactAsync(async () => {
      await mocks.confirmSheet.mock.calls[0][0].onConfirm()
    })
    expect(await media.get(HASH)).toMatchObject({ mime: 'image/jpeg', pending: true })
    expect(store.importBackup).toHaveBeenCalledTimes(1)
    expect(store.importBackup.mock.calls[0][0].customEx[0].media.hash).toBe(HASH)
    expect(store.importBackup.mock.calls[0][1]).toEqual({ mergeWith: null }) // the replace
  })

  // QA, v1.3.9: the import replaced a workout another device had synced meanwhile, unsaid.
  it('importing over a server that has workouts the backup lacks says how many, and can merge them in', async () => {
    signIn(null)
    conflict = { workouts: 2, state: { workouts: [] }, rev: 9 }
    await mount()
    pick(new File([JSON.stringify(stateWithPhoto())], 'backup.json'))
    await until(() => mocks.menuSheet.mock.calls.length > 0)
    expect(mocks.confirmSheet).not.toHaveBeenCalled()
    const sheet = mocks.menuSheet.mock.calls[0][0]
    expect(sheet.subtitle).toBe(
      'The server has 2 workouts that are not in this backup, logged since it was made or on another device. Replacing deletes them.',
    )
    const items = menuItemsOf<{ label: string; onClick?: () => unknown }>(sheet)
    expect(items.map((i) => i.label)).toEqual(['Replace anyway', 'Merge them in', 'Cancel'])
    await interactAsync(async () => {
      await requiredTestValue(items[1].onClick)()
    })
    expect(store.importBackup).toHaveBeenCalledTimes(1)
    expect(store.importBackup.mock.calls[0][1]).toEqual({ mergeWith: conflict })
    await interactAsync(async () => {
      await requiredTestValue(items[0].onClick)()
    })
    expect(store.importBackup.mock.calls[1][1]).toEqual({ mergeWith: null })
  })

  it('an import confirmed after the account changed does nothing', async () => {
    signIn(null)
    await mount()
    pick(new File([JSON.stringify(stateWithPhoto())], 'backup.json'))
    await until(() => mocks.confirmSheet.mock.calls.length > 0)
    interact(() => useStore.setState({ user: { id: 'u2', name: 'Bo' } }))
    await interactAsync(async () => {
      await mocks.confirmSheet.mock.calls[0][0].onConfirm()
    })
    expect(store.importBackup).not.toHaveBeenCalled()
  })

  it('Reset, signed in: says so, pushes, asks the server to sweep, and keeps only what a stash refers to', async () => {
    signIn({ media: { imageMB: 2 } })
    const other = 'c'.repeat(64)
    await media.put(HASH, new Blob([PHOTO]), { mime: 'image/jpeg', pending: false })
    await media.put(other, new Blob(['x']), { mime: 'image/png', pending: true })
    stashed = new Set([other])
    await mount()
    interact(() => requiredTestValue(row('Reset everything')).click())
    expect(mocks.confirmSheet.mock.calls[0][0]).toMatchObject({
      title: 'Reset everything?',
      message:
        'Deletes your plan, workouts, body weight, photos and videos from your profile on this server and on every signed-in device. This cannot be undone.',
      confirmText: 'Delete everything',
      danger: true,
    })
    interact(() => mocks.confirmSheet.mock.calls[0][0].onConfirm())
    await until(async () => !(await media.has(HASH)))
    expect(mocks.forget).toHaveBeenCalled()
    expect(store.resetEverything).toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith('All data reset')
    expect(store.pushState).toHaveBeenCalled()
    expect(mocks.api.mock.calls.map((c) => c[0])).toContain('/api/media/sweep')
    expect(await media.has(HASH)).toBe(false)
    expect(await media.has(other)).toBe(true)
  })

  // A guest's data lives in this browser only; a signed-in wipe reaches the server, the Coach's file too.
  it('Reset, guest: says the wipe is local, resets, never calls the Coach', async () => {
    await mount()
    interact(() => requiredTestValue(row('Reset everything')).click())
    expect(mocks.confirmSheet.mock.calls[0][0].message).toBe(
      'Deletes your plan, workouts, body weight, photos and videos on this device. This cannot be undone.',
    )
    interact(() => mocks.confirmSheet.mock.calls[0][0].onConfirm())
    expect(store.resetEverything).toHaveBeenCalledTimes(1)
    expect(mocks.forget).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith('All data reset')
    await settle()
  })

  it('Reset, signed in: a failing Coach call does not block the reset', async () => {
    signIn(null, { status: 'offline' })
    mocks.forget.mockRejectedValueOnce(new Error('offline'))
    await mount()
    confirmReset()
    await settle()
    expect(mocks.forget).toHaveBeenCalledTimes(1)
    expect(store.resetEverything).toHaveBeenCalledTimes(1)
    expect(toast).toHaveBeenCalledWith('All data reset')
  })

  it('Reset: no sweep before the empty state is on the server, nor for a guest', async () => {
    signIn({ media: { imageMB: 2 } }, { status: 'offline' })
    await mount()
    confirmReset()
    await until(() => store.pushState.mock.calls.length > 0)
    await settle()
    expect(mocks.api.mock.calls.map((c) => c[0])).not.toContain('/api/media/sweep')
    interact(() => root.unmount())
    root = mountRoot(host)
    useStore.setState({ user: null, sync: { status: 'ok' } as never })
    mocks.confirmSheet.mockClear()
    mocks.api.mockClear()
    mocks.forget.mockClear()
    await media.put(HASH, new Blob([PHOTO]), { mime: 'image/jpeg', pending: true })
    await mount()
    confirmReset()
    await until(async () => !(await media.has(HASH)))
    expect(mocks.api).not.toHaveBeenCalled()
    expect(mocks.forget).not.toHaveBeenCalled()
    expect(await media.has(HASH)).toBe(false)
  })
})
