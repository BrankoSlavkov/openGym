/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A routines-library link (LibraryLink.solid.ts, migration-plan.md C2): a website page opens in the
// browser, the same link twice in a row opens once, and a routine that cannot be fetched says so in
// the Solid confirm sheet, whose button opens the website instead.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { openLibraryLink } from './LibraryLink.solid.ts'
import { useUI } from '../store/useUI.ts'
import type { TestRoot } from '../test-mount.ts'
import { interact, interactAsync } from '../test-mount.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'

const mounted: TestRoot[] = []
let open: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  open = vi.spyOn(window, 'open').mockImplementation(() => null)
})
afterEach(() => {
  unmountAll(mounted)
  open.mockRestore()
})

describe('openLibraryLink', () => {
  it('opens a website page in the browser, once for a double tap', async () => {
    const link = { kind: 'page' as const, browserUrl: 'https://example.org/routines/' }
    expect(await openLibraryLink(link, { now: 1000 })).toBe(false)
    expect(await openLibraryLink(link, { now: 2000 })).toBe(false)
    expect(open).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith(link.browserUrl, '_blank', 'noopener,noreferrer')
  })

  it('a routine that cannot be fetched asks to open the website instead', async () => {
    const link = {
      kind: 'routine' as const,
      pageUrl: 'https://example.org/r/push.json',
      browserUrl: 'https://example.org/r/push',
    }
    const fetchImpl = vi.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch
    const opened = await interactAsync(() =>
      openLibraryLink(link as never, { fetchImpl, now: 10_000, authorOf: async () => '' }),
    )
    expect(opened).toBe(false)
    expect(useUI.getState().toastMsg).toBe('Fetching the routine…')
    const host = mountTopSheet(mounted)
    expect(host.textContent).toContain('Couldn’t fetch that routine')
    expect(host.textContent).toContain('No signal, or the library is having a nap.')
    interact(() => buttonIn(host, 'Open in browser')!.click())
    expect(open).toHaveBeenCalledWith(link.browserUrl, '_blank', 'noopener,noreferrer')
  })
})
