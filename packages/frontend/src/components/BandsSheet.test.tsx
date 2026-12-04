// @vitest-environment happy-dom
// The band editor (Solid since B3; moved from Bands.test.tsx): the usual five in one tap, and
// night QA 146: every keystroke saved a trimmed name, so "Extra Heavy" came out "ExtraHeavy" and an
// emptied name snapped back to the old one.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { bandsSheet } from './BandsSheet.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const bands = () => requiredTestValue(useStore.getState().S.bands)
const type = (el: Element, value: string) => interact(() => typeInto(el, value))
beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('the band editor', () => {
  it('keeps the spaces you type, and an emptied name is yours to retype', () => {
    useStore.setState((s) => ({ S: { ...s.S, bands: [{ id: 'r', name: 'Red', color: '#eb5757' }] } }))
    bandsSheet()
    const host = mountTopSheet(mounted)
    interact(() => $(host, '.bandrow-main').click())
    const [name, level] = host.querySelectorAll<HTMLInputElement>('.bandedit input')
    type(name, 'Extra ')
    expect(name.value).toBe('Extra ')
    type(name, 'Extra Heavy')
    type(level, 'Level 3')
    expect(bands()[0]).toMatchObject({ name: 'Extra Heavy', level: 'Level 3' })
    // The same field, still in the page: a save does not redraw the row under the typing.
    expect(host.querySelector('.bandedit input')).toBe(name)
    type(name, '')
    expect(name.value).toBe('')
    type(name, 'Mini')
    expect(bands()[0].name).toBe('Mini')
  })

  it('starts with the usual five, moves one down and removes one', () => {
    useStore.setState((s) => ({ S: { ...s.S, bands: [] } }))
    bandsSheet()
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe('Resistance bands')
    interact(() => buttonIn(host, 'Start with the usual five')!.click())
    expect(bands()).toHaveLength(5)
    expect(buttonIn(host, 'Start with the usual five')).toBeUndefined()
    const first = bands()[0]
    const second = bands()[1]
    expect(host.querySelector<HTMLButtonElement>(`[aria-label="Move ${first.name} up"]`)!.disabled).toBe(true)
    interact(() => host.querySelector<HTMLButtonElement>(`[aria-label="Move ${first.name} down"]`)!.click())
    expect(
      bands()
        .map((b) => b.id)
        .slice(0, 2),
    ).toEqual([second.id, first.id])
    interact(() => host.querySelectorAll<HTMLButtonElement>('.bandrow-main')[0].click())
    expect(host.querySelector('.bandrow-main')!.getAttribute('aria-expanded')).toBe('true')
    interact(() => buttonIn(host, `Remove ${second.name}`)!.click())
    expect(bands()).toHaveLength(4)
    expect(host.querySelector('.bandedit')).toBeNull()
  })
})
