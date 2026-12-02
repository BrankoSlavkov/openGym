/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, type TestRoot } from '../test-mount.ts'
import { useUI } from '../store/useUI.ts'
import { loadSolidSheets, shareCardSheet } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'
import { $ } from '../test-dom.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import { saveImage } from '../lib/share-image.ts'

vi.mock('../lib/share-image.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/share-image.ts')>()),
  saveImage: vi.fn(async () => true),
}))

const mounted: TestRoot[] = []
beforeAll(() => loadSolidSheets())
beforeEach(() => {
  useUI.setState({ sheets: [] })
  localStorage.removeItem('og_share_card')
})
afterEach(() => {
  unmountAll(mounted)
  vi.restoreAllMocks()
})

it('keeps the previous preview while redrawing, saves the new image and closes', async () => {
  const story = new Blob(['story'], { type: 'image/png' })
  const square = new Blob(['square'], { type: 'image/png' })
  let resolveSquare!: (blob: Blob) => void
  const pending = new Promise<Blob>((resolve) => {
    resolveSquare = resolve
  })
  const url = vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:story').mockReturnValueOnce('blob:square')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

  shareCardSheet({
    title: 'Your year',
    shareTitle: 'Your year',
    name: 'rep-ledger.png',
    render: ({ format }) => (format === 'story' ? story : pending),
  })
  const host = mountTopSheet(mounted)
  const preview = () => $(host, 'img[alt="Preview of the image to share"]').getAttribute('src')
  expect(requiredTestValue(buttonIn(host, 'Save image')).disabled).toBe(true)
  await interactAsync(async () => {})
  expect(preview()).toBe('blob:story')
  interact(() => requiredTestValue(buttonIn(host, 'Square 1:1')).click())
  expect($(host, '.share-card').classList.contains('share-square')).toBe(true)
  expect(preview()).toBe('blob:story')
  await interactAsync(async () => resolveSquare(square))
  expect(preview()).toBe('blob:square')
  expect(url.mock.calls).toEqual([[story], [square]])
  expect(revoke).toHaveBeenCalledWith('blob:story')
  await interactAsync(async () => requiredTestValue(buttonIn(host, 'Save image')).click())
  expect(saveImage).toHaveBeenCalledWith(square, 'rep-ledger.png', 'Your year', undefined)
  expect(useUI.getState().sheets).toHaveLength(0)
  unmountAll(mounted)
  expect(revoke).toHaveBeenCalledWith('blob:square')
})
