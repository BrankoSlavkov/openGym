/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import { requiredTestValue } from '../../test-required.ts'
import { sheetNode } from '../../components/sheets/top-sheet.test-util.ts'
import RestSection from './RestSection.solid.tsx'
import Modals from '../../components/Modals.solid.tsx'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  useStore.setState({
    user: null,
    S: { ...useStore.getInitialState().S, restSec: 90, restPauseSec: 15 },
  })
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(() => <RestSection />))
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((row) => row.querySelector('.lrow-t')?.textContent === title)

describe('the rest wheels', () => {
  const doneIn = (sheet: SheetEntry) => {
    const h = document.createElement('div')
    document.body.appendChild(h)
    const r = mountRoot(h)
    interact(() => r.render(sheetNode(sheet)))
    return { h, r }
  }
  it('Rest timer opens the wheel and stores any value as seconds in restSec', async () => {
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Rest timer')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('1:30')
    interact(() => requiredTestValue(rowTitled('Rest timer')).click())
    const { h, r } = doneIn(requiredTestValue(useUI.getState().sheets.at(-1)))
    expect(requiredTestValue(h.querySelector<HTMLElement>('h3')).textContent).toBe('Rest timer')
    const [min, sec] = h.querySelectorAll<HTMLElement>('[role="spinbutton"]')
    expect(min.getAttribute('aria-valuemax')).toBe('15')
    interact(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }))
    })
    interact(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    })
    interact(() => {
      requiredTestValue(
        [...h.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Done'),
      ).click()
    })
    expect(useStore.getState().S.restSec).toBe(101)
    interact(() => r.unmount())
    h.remove()
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Rest timer')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('1:41')
  })

  it('0:00 is the timer off', async () => {
    useStore.getState().update((s) => {
      s.restSec = 0
    })
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Rest timer')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('Off')
  })

  it('Rest-pause rest uses the wheel too, 5 s to 5 minutes', async () => {
    mount()
    interact(() => requiredTestValue(rowTitled('Rest-pause rest')).click())
    const { h, r } = doneIn(requiredTestValue(useUI.getState().sheets.at(-1)))
    const [min, sec] = h.querySelectorAll<HTMLElement>('[role="spinbutton"]')
    expect(min.getAttribute('aria-valuemax')).toBe('5')
    interact(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    })
    interact(() => {
      requiredTestValue(
        [...h.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Done'),
      ).click()
    })
    expect(useStore.getState().S.restPauseSec).toBe(5)
    interact(() => r.unmount())
    h.remove()
  })
})

// Discord (seals187): one warm-up rest for every exercise without its own (was Settings.warmup-bars.test.tsx).
describe('rest between warm-ups', () => {
  const value = () =>
    requiredTestValue(requiredTestValue(rowTitled('Rest between warm-ups')).querySelector<HTMLElement>('.lrow-v'))
      .textContent
  // Taps the button named `label` in the top sheet, drawn by the Solid sheet host.
  let sheetHost: HTMLDivElement, sheetRoot: TestRoot
  beforeEach(() => {
    sheetHost = document.createElement('div')
    document.body.appendChild(sheetHost)
    sheetRoot = mountRoot(sheetHost)
    interact(() => sheetRoot.render(() => <Modals />))
  })
  afterEach(() => {
    interact(() => useUI.setState({ sheets: [] }))
    interact(() => sheetRoot.unmount())
    sheetHost.remove()
  })
  const tapInSheet = (label: string) => {
    const item =
      [...sheetHost.querySelectorAll<HTMLElement>('.menu-item')].find(
        (r) => r.querySelector('.tt')?.textContent === label,
      ) ?? [...sheetHost.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent.trim() === label)
    interact(() => requiredTestValue(item).click())
  }
  const open = () => interact(() => requiredTestValue(rowTitled('Rest between warm-ups')).click())

  it('an older profile reads like the work sets and stores nothing', () => {
    mount()
    expect(value()).toBe('Like the work sets')
    expect('warmupRestSec' in useStore.getState().S).toBe(false)
  })

  it('no timer is a 0, a picked time its seconds, and like the work sets takes the key away', () => {
    mount()
    open()
    tapInSheet('No timer')
    expect(useStore.getState().S.warmupRestSec).toBe(0)
    expect(value()).toBe('No timer')
    open()
    tapInSheet('Pick a time')
    tapInSheet('Done')
    expect(useStore.getState().S.warmupRestSec).toBe(30)
    expect(value()).toBe('30s')
    open()
    tapInSheet('Like the work sets')
    expect('warmupRestSec' in useStore.getState().S).toBe(false)
    expect(value()).toBe('Like the work sets')
  })
})
