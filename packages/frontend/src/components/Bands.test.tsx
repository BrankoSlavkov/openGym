/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The band chips in Solid (migration-plan.md, E1; the same cases as Bands.test.tsx): the chips under
// a set pick and unpick bands, and with no bands yet the one chip opens the editor.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createSignal } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { BandChips } from './Bands.solid.tsx'
import { loadSolidSheets } from './sheets/solid-sheets-lazy.ts'

// The editor opens from the lazy sheet chunk; loaded ahead, it opens in the same tick.
beforeAll(() => loadSolidSheets())

let root: TestRoot, host: HTMLDivElement
const mount = (view: () => import('@solidjs/web').JSX.Element) => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(view))
}
beforeEach(() => useUI.setState({ sheets: [] }))
afterEach(() => {
  interact(() => root?.unmount())
  host?.remove()
})

describe('BandChips', () => {
  it('shows each band and reports the tapped one, picked ones pressed', () => {
    useStore.setState((s) => ({
      S: {
        ...s.S,
        bands: [
          { id: 'r', name: 'Red', color: '#eb5757' },
          { id: 'y', name: 'Yellow', color: '#f2c94c', level: 'L2' },
        ],
      },
    }))
    const [value, setValue] = createSignal<string[]>(['y'])
    const taps: string[] = []
    mount(() => (
      <BandChips
        value={value()}
        label="Bands for set 1"
        class="plan"
        onToggle={(id) => {
          taps.push(id)
          setValue((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))
        }}
      />
    ))
    const group = requiredTestValue(host.querySelector('.bandchips.plan'))
    expect(group.getAttribute('aria-label')).toBe('Bands for set 1')
    const chips = [...host.querySelectorAll<HTMLButtonElement>('button.chip.band')]
    expect(chips.map((b) => b.textContent)).toEqual(['Red', 'YellowL2'])
    expect(chips.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    interact(() => chips[0].click())
    expect(taps).toEqual(['r'])
    // The same chips, now pressed: a pick changes the press, not the row.
    expect(chips.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'true'])
    expect(chips[0].classList.contains('on-band')).toBe(true)
    expect(host.querySelectorAll('button.chip.band')[0]).toBe(chips[0])
  })

  it('without bands offers to add them, opening the editor', () => {
    useStore.setState((s) => ({ S: { ...s.S, bands: [] } }))
    mount(() => <BandChips value={[]} onToggle={() => {}} />)
    const add = requiredTestValue(host.querySelector<HTMLButtonElement>('button.chip.add'))
    expect(add.textContent).toMatch(/Add your bands/)
    interact(() => add.click())
    expect(useUI.getState().sheets).toHaveLength(1)
  })
})
