/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useUI } from '../store/useUI.ts'
import { fmtDate } from '../lib/format.ts'
import { byDate } from '../lib/photo-compare.ts'
import { openProgressCompare } from './progress-photos/open-progress-compare.solid.tsx'
import type { ProgressPhotoEntry } from './progress-photos/photo-gallery-model.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { buttonIn, mountTopSheet, unmountAll } from '../components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import { $ } from '../test-dom.test-util.ts'

const photo = (d: string, n: number): ProgressPhotoEntry => ({
  d,
  key: 'k' + n,
  start: 0,
  day: true,
  m: { kind: 'image', hash: String(n).padStart(64, '0'), mime: 'image/jpeg', width: 3, height: 4, size: 10, at: 1 },
})

const mounted: TestRoot[] = []
const hosts: HTMLDivElement[] = []
const mount = () => {
  const host = mountTopSheet(mounted)
  hosts.push(host)
  return host
}
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(480)
})
afterEach(() => {
  unmountAll(mounted)
  hosts.splice(0).forEach((host) => host.remove())
  document.documentElement.removeAttribute('dir')
  useUI.getState().closeAll()
  vi.restoreAllMocks()
})

describe('before/after compare in a right-to-left language', () => {
  it('keeps the stage left-to-right so the handle follows the finger and "before" sits on the before photo', () => {
    document.documentElement.setAttribute('dir', 'rtl')
    openProgressCompare(photo('2026-01-01', 1), photo('2026-03-01', 2))
    const host = mount()
    expect($(host, '.pcmp-stage').getAttribute('dir')).toBe('ltr')
  })
})

describe('comparing more than two (#950)', () => {
  it('takes up to nine, oldest first, with no slider choice past two', () => {
    const list = Array.from({ length: 11 }, (_, i) => photo('2026-0' + (9 - (i % 9)) + '-01', i + 1))
    openProgressCompare(list)
    const host = mount()
    expect(host.textContent).not.toContain('Slider')
    expect(host.querySelector('[aria-label="Share as image"]')).not.toBeNull()
    expect([...host.querySelectorAll('.pcmp-cell .pp-pill')].map((el) => el.textContent)).toEqual(
      byDate(list)
        .slice(0, 9)
        .map((p) => fmtDate(p.d, true)),
    )
  })

  it('two photos offer the slider and side by side', () => {
    openProgressCompare(photo('2026-03-01', 2), photo('2026-01-01', 1))
    const host = mount()
    expect(host.textContent).toContain('Slider')
    expect(host.textContent).toContain('Side by side')
    expect(host.textContent).toContain('59 days apart')
    const slider = $(host, '[role="slider"]')
    interact(() => slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    expect(slider.getAttribute('aria-valuenow')).toBe('55')
    interact(() => requiredTestValue(buttonIn(host, 'Side by side')).click())
    expect(host.querySelectorAll('.pcmp-cell')).toHaveLength(2)
  })

  it('one photo opens nothing', () => {
    const before = useUI.getState().sheets.length
    openProgressCompare([photo('2026-03-01', 2)])
    expect(useUI.getState().sheets.length).toBe(before)
  })
})
