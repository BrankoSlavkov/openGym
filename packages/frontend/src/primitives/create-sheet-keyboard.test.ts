// @vitest-environment happy-dom
// createSheetKeyboard: a sheet with a text field is lifted above the on-screen keyboard and capped
// to the height left above it, through two custom properties on the `.sheet` (index.css).
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createRoot, createSignal, flush } from 'solid-js'
import { createSheetKeyboard } from './create-sheet-keyboard.ts'

class FakeViewport extends EventTarget {
  height = 800
  offsetTop = 0
}
let viewport: FakeViewport
let sheet: HTMLElement
let input: HTMLInputElement
const prop = (name: string) => sheet.style.getPropertyValue(name)

beforeEach(() => {
  viewport = new FakeViewport()
  Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
  sheet = document.body.appendChild(document.createElement('div'))
  sheet.className = 'sheet'
  input = sheet.appendChild(document.createElement('input'))
})
afterEach(() => {
  document.body.innerHTML = ''
})

describe('createSheetKeyboard', () => {
  it('writes the keyboard inset and the visible height, and follows the viewport', () => {
    const dispose = createRoot((d) => {
      createSheetKeyboard(() => input)
      return d
    })
    flush()
    expect(prop('--picker-keyboard-bottom')).toBe('0px')
    expect(prop('--picker-visual-height')).toBe('800px')
    viewport.height = 500 // the keyboard opened
    viewport.dispatchEvent(new Event('resize'))
    expect(prop('--picker-keyboard-bottom')).toBe('300px')
    expect(prop('--picker-visual-height')).toBe('500px')
    viewport.offsetTop = 100 // the page scrolled under it
    viewport.dispatchEvent(new Event('scroll'))
    expect(prop('--picker-keyboard-bottom')).toBe('200px')
    dispose()
    // The sheet outlives the field: it is left the way it was found.
    expect(prop('--picker-keyboard-bottom')).toBe('')
    expect(prop('--picker-visual-height')).toBe('')
    viewport.height = 400
    viewport.dispatchEvent(new Event('resize'))
    expect(prop('--picker-visual-height')).toBe('')
  })

  it('switched off it leaves the sheet alone; switched back on it measures at once', () => {
    const [on, setOn] = createSignal(false)
    const dispose = createRoot((d) => {
      createSheetKeyboard(() => input, on)
      return d
    })
    flush()
    expect(prop('--picker-visual-height')).toBe('')
    setOn(true)
    flush()
    expect(prop('--picker-visual-height')).toBe('800px')
    setOn(false)
    flush()
    expect(prop('--picker-visual-height')).toBe('')
    dispose()
  })

  it('hands back the sync, for onFocus, before the viewport says anything', () => {
    let sync!: () => void
    const dispose = createRoot((d) => {
      sync = createSheetKeyboard(() => input)
      return d
    })
    flush()
    viewport.height = 450
    sync()
    expect(prop('--picker-keyboard-bottom')).toBe('350px')
    dispose()
  })

  it('a field outside any sheet, or a browser without a visual viewport, is a no-op', () => {
    const loose = document.body.appendChild(document.createElement('input'))
    const a = createRoot((d) => {
      createSheetKeyboard(() => loose)()
      return d
    })
    flush()
    a()
    Object.defineProperty(window, 'visualViewport', { value: null, configurable: true })
    const b = createRoot((d) => {
      createSheetKeyboard(() => input)()
      return d
    })
    flush()
    expect(prop('--picker-visual-height')).toBe('')
    b()
  })
})
