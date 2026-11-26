import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Reddit band colours: the chips under a set pick and unpick bands, and with no bands yet the one
// chip opens the editor (Solid since B3: its own cases are in BandsSheet.solid.test.tsx).
import React from 'react'
import { afterEach, beforeAll, describe, expect, it } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { BandChips } from './Bands.tsx'
import { loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

// The editor opens from the lazy sheet chunk; loaded ahead, it opens in the same tick.
beforeAll(() => loadSolidSheets())

let root: TestRoot, host: HTMLElementTagNameMap['div']
const mount = (el: React.JSX.Element) => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() => root.render(el))
}
afterEach(() => {
  void interact(() => root?.unmount())
  host?.remove()
})

describe('BandChips', () => {
  it('shows each band and reports the tapped one, picked ones pressed', () => {
    useStore.setState((s) => ({
      S: {
        ...s.S,
        bands: [
          { id: 'r', name: 'Red', color: '#eb5757' },
          { id: 'y', name: 'Yellow', color: '#f2c94c' },
        ],
      },
    }))
    const taps: Array<string> = []
    mount(<BandChips value={['y']} onToggle={(id) => taps.push(id)} />)
    const chips = [...host.querySelectorAll<HTMLButtonElement>('button.chip.band')]
    expect(chips.map((b) => b.textContent)).toEqual(['Red', 'Yellow'])
    expect(chips.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    void interact(() => chips[0].click())
    expect(taps).toEqual(['r'])
  })

  it('without bands offers to add them, opening the editor', () => {
    useStore.setState((s) => ({ S: { ...s.S, bands: [] } }))
    const opened: Array<(close: () => void) => React.ReactNode> = []
    const was = useUI.getState().openSheet
    useUI.setState({ openSheet: (fn) => { opened.push(fn); return { id: 'test-sheet', close: () => {}, lock: () => {} } } })
    try {
      mount(<BandChips value={[]} onToggle={() => {}} />)
      const add = host.querySelector<HTMLButtonElement>('button.chip.add')
      expect(requiredTestValue(add).textContent).toMatch(/Add your bands/)
      void interact(() => requiredTestValue(add).click())
      expect(opened).toHaveLength(1)
    } finally {
      useUI.setState({ openSheet: was })
    }
  })
})
