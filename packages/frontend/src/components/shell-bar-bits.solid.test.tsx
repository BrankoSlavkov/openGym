/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The small shell parts in Solid (migration-plan.md, A3): the timer's theme blink, the logo, and a
// paused session's clock.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import TimerFlash from './TimerFlash.solid.tsx'
import BrandLogo, { BrandMark } from './BrandLogo.solid.tsx'
import Elapsed from './Elapsed.solid.tsx'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

describe('TimerFlash', () => {
  it('blinks the opposite theme twice and settles back on the one the user had', () => {
    vi.useFakeTimers()
    const de = document.documentElement
    de.dataset.theme = 'dark'
    interact(() => root.render(() => <TimerFlash />))
    expect(host.innerHTML).toBe('')
    expect(de.dataset.theme).toBe('dark')
    interact(() => useUI.setState((s) => ({ timerFlashId: s.timerFlashId + 1 })))
    const seen: (string | undefined)[] = []
    for (let i = 0; i < 4; i++) {
      interact(() => vi.advanceTimersByTime(i === 0 ? 0 : 600))
      seen.push(de.dataset.theme)
    }
    expect(seen).toEqual(['light', 'dark', 'light', 'dark'])
  })

  it('a flash cut short by unmounting restores the theme at once', () => {
    vi.useFakeTimers()
    const de = document.documentElement
    de.dataset.theme = 'light'
    interact(() => root.render(() => <TimerFlash />))
    interact(() => useUI.setState((s) => ({ timerFlashId: s.timerFlashId + 1 })))
    interact(() => vi.advanceTimersByTime(10))
    expect(de.dataset.theme).toBe('dark')
    interact(() => root.unmount())
    expect(de.dataset.theme).toBe('light')
  })
})

describe('the logo', () => {
  it('draws the mark at its height, the width following 352:174, hidden from assistive tech', () => {
    interact(() => root.render(() => <BrandMark height={28} />))
    const svg = host.querySelector('svg')!
    expect(svg.getAttribute('height')).toBe('28')
    expect(Number(svg.getAttribute('width'))).toBeCloseTo((28 * 352) / 174)
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('fill')).toBe('#a3e635')
    expect(svg.querySelectorAll('rect')).toHaveLength(5)
  })

  it('draws the lockup as "RepLedger", left to right, at its type size', () => {
    interact(() => root.render(() => <BrandLogo size={20} as="h1" class="x" />))
    const h1 = host.querySelector('h1')!
    expect(h1.textContent).toBe('RepLedger')
    expect(h1.getAttribute('dir')).toBe('ltr')
    expect(h1.style.fontSize).toBe('20px')
    expect(h1.classList.contains('x')).toBe(true)
  })
})

describe('Elapsed', () => {
  it('stands still at the pause of a paused workout', () => {
    vi.useFakeTimers()
    const now = Date.now()
    interact(() => root.render(() => <Elapsed start={now - 65_000} pausedAt={now - 5_000} />))
    expect(host.textContent).toBe('1:00')
    interact(() => vi.advanceTimersByTime(3000))
    expect(host.textContent).toBe('1:00')
  })
})

describe('the shell bar’s icons', () => {
  it('are the very drawings Icon.solid.tsx uses under the same names', async () => {
    const { SHELL_ICONS } = await import('./shell-icon.solid.tsx')
    const { LUCIDE_ICONS } = await import('./icon-lucide.solid.ts')
    for (const [name, icon] of Object.entries(SHELL_ICONS)) expect(LUCIDE_ICONS[name], name).toBe(icon)
  })
})
