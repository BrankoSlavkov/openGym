// @vitest-environment happy-dom
// The machine cards of an equipment profile (#923, Solid since B3): ticked from `initial`, a tap
// picks or unpicks, a group's All and None, the search narrows the cards, and Save hands back the
// ticked kinds in catalogue order and closes.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useUI } from '../store/useUI.ts'
import { KIND_IDS } from '../lib/machine-kinds.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { machinePickerSheet } from './MachinePicker.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const card = (host: ParentNode, name: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('.mk-card')].find((c) => c.querySelector('.mk-n')?.textContent === name)
const status = (host: ParentNode) => host.querySelector('[role="status"]')!.textContent
beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('machine picker', () => {
  it('ticks the initial kinds, toggles a card and saves in catalogue order', () => {
    let saved: string[] | null = null
    machinePickerSheet({ gymName: 'Home', initial: [KIND_IDS[2]!], onDone: (k) => (saved = k) })
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe('Which machines does Home have?')
    expect(status(host)).toBe(`1 of ${KIND_IDS.length} picked`)
    const press = card(host, 'Leg press')!
    expect(press.getAttribute('aria-pressed')).toBe('false')
    interact(() => press.click())
    expect(press.getAttribute('aria-pressed')).toBe('true')
    expect(press.classList.contains('on')).toBe(true)
    expect(press.textContent).toMatch(/\d+ exercises?/)
    expect(status(host)).toBe(`2 of ${KIND_IDS.length} picked`)
    interact(() => buttonIn(host, 'Save')!.click())
    expect(saved).toEqual(KIND_IDS.filter((id) => id === 'leg-press' || id === KIND_IDS[2]))
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('picks a group, picks all and clears all', () => {
    machinePickerSheet({ initial: [], onDone: () => {} })
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe('Which machines does your gym have?')
    const none = host.querySelector<HTMLButtonElement>('[aria-label="None of Legs"]')!
    expect(none.disabled).toBe(true)
    interact(() => host.querySelector<HTMLButtonElement>('[aria-label="All of Legs"]')!.click())
    expect(host.querySelector<HTMLButtonElement>('[aria-label="All of Legs"]')!.disabled).toBe(true)
    expect(none.disabled).toBe(false)
    expect(card(host, 'Leg press')!.getAttribute('aria-pressed')).toBe('true')
    interact(() => buttonIn(host, 'Pick all')!.click())
    expect(status(host)).toBe(`${KIND_IDS.length} of ${KIND_IDS.length} picked`)
    interact(() => buttonIn(host, 'Clear all')!.click())
    expect(status(host)).toBe(`0 of ${KIND_IDS.length} picked`)
  })

  it('narrows the cards by a search, alias included, and says when nothing matches', () => {
    machinePickerSheet({ initial: [], onDone: () => {} })
    const host = mountTopSheet(mounted)
    interact(() => typeInto(host.querySelector('input[aria-label="Search machines"]'), 'lp'))
    expect(card(host, 'Leg press')).toBeTruthy()
    expect(host.querySelectorAll('section').length).toBeLessThan(5)
    interact(() => typeInto(host.querySelector('input[aria-label="Search machines"]'), 'zzzz'))
    expect(host.querySelectorAll('.mk-card')).toHaveLength(0)
    expect(host.querySelector('.empty')!.textContent).toContain('No machine by that name.')
    interact(() => host.querySelector<HTMLButtonElement>('.searchf .clear')!.click())
    expect(host.querySelectorAll('section')).toHaveLength(5)
  })
})
