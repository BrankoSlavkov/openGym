/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// How hard a cardio set felt, on its row, in Solid (migration-plan.md, E1): "Rate it" until rated,
// then "RPE 7" tinted like other effort values; the tap goes to the caller.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal } from 'solid-js'
import { effortColor } from '../lib/effort.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { unmountAll } from './sheets/top-sheet.test-util.ts'
import { drawInto } from './workout-pieces/draw.test-util.ts'
import CardioEffortChip from './CardioEffortChip.solid.tsx'

const mounted: TestRoot[] = []
afterEach(() => unmountAll(mounted))

describe('CardioEffortChip', () => {
  it('asks to be rated, then shows the rating in its colour', () => {
    const [value, setValue] = createSignal<number | null>(null)
    const open = vi.fn()
    const host = drawInto(mounted, () => <CardioEffortChip value={value()} onOpen={open} class="x" />)
    const btn = requiredTestValue(host.querySelector<HTMLButtonElement>('button.cardio-eff'))
    expect(btn.textContent).toBe('Rate it')
    expect(btn.getAttribute('aria-label')).toBe('Rate how hard it felt')
    expect(btn.classList.contains('x')).toBe(true)
    expect(btn.classList.contains('on')).toBe(false)
    interact(() => btn.click())
    expect(open).toHaveBeenCalledOnce()
    interact(() => setValue(7))
    expect(btn.textContent).toBe('RPE 7')
    expect(btn.getAttribute('aria-label')).toBe('How hard it felt: RPE 7')
    expect(btn.classList.contains('on')).toBe(true)
    expect(btn.style.getPropertyValue('--eff')).toBe(String(effortColor(3)))
  })

  it('can be disabled', () => {
    const host = drawInto(mounted, () => <CardioEffortChip value={5} onOpen={() => {}} disabled />)
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('button')).disabled).toBe(true)
  })
})
