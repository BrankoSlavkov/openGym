import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Reddit band colours: the chips under a set pick and unpick bands, and with no bands yet the one
// chip opens the editor, where the usual five can be added in one tap.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { BandChips, bandsSheet } from './Bands.tsx'
import { $ } from '../test-dom.test-util.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

let root: import('react-dom/client').Root, host: HTMLElementTagNameMap['div']
const mount = (el: React.JSX.Element) => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => root.render(el))
}
afterEach(() => {
  void act(() => root?.unmount())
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
    void act(() => chips[0].click())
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
      void act(() => requiredTestValue(add).click())
      expect(opened).toHaveLength(1)
    } finally {
      useUI.setState({ openSheet: was })
    }
  })
})

// Night QA 146: every keystroke saved a trimmed name, so "Extra Heavy" came out "ExtraHeavy" and
// an emptied name snapped back to the old one.
describe('the band editor', () => {
  const type = (input: { dispatchEvent: (arg0: Event) => void }, value: string) =>
    act(() => {
      requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set).call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  it('keeps the spaces you type, and an emptied name is yours to retype', () => {
    useStore.setState((s) => ({ S: { ...s.S, bands: [{ id: 'r', name: 'Red', color: '#eb5757' }] } }))
    let sheet: ((close: () => void) => React.ReactNode) | undefined
    const was = useUI.getState().openSheet
    useUI.setState({
      openSheet: (fn) => {
        sheet = fn
        return { id: 'test-sheet', close: () => {}, lock: () => {} }
      },
    })
    try {
      bandsSheet()
      mount(<>{requiredTestValue(sheet)(() => {})}</>)
      void act(() => $(host, '.bandrow-main').click())
      const [name, level] = host.querySelectorAll<HTMLInputElement>('.bandedit input')
      type(name, 'Extra ')
      expect(name.value).toBe('Extra ')
      type(name, 'Extra Heavy')
      type(level, 'Level 3')
      expect(requiredTestValue(useStore.getState().S.bands)[0]).toMatchObject({ name: 'Extra Heavy', level: 'Level 3' })
      type(name, '')
      expect(name.value).toBe('')
      type(name, 'Mini')
      expect(requiredTestValue(useStore.getState().S.bands)[0].name).toBe('Mini')
    } finally {
      useUI.setState({ openSheet: was })
    }
  })
})
