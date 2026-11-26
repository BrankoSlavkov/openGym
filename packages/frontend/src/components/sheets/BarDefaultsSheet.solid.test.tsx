/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Your bars: one weight per bar type for the list's unit, from a stepper or the quick picks, back to
// the standard bars in one tap; a kg/lb switch while an exercise uses the other unit; and, with gyms
// set up, whose list it is and "Copy from" another gym. (The editor's side of it stays in
// sheets.plates.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { barTypeWeight } from '../../lib/bar.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { barDefaultsSheet } from './BarDefaultsSheet.solid.tsx'
import { buttonIn, mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const install = (extra: Partial<ProfileState> = {}) =>
  useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg', ...extra }, user: null })
const open = () => {
  barDefaultsSheet()
  return mountTopSheet(mounted)
}
const block = (host: ParentNode, label: string) =>
  [...host.querySelectorAll<HTMLElement>('.stp-w')]
    .find((el) => el.querySelector('.stp-l')?.textContent.trim() === label)!
    .closest('.row')!.parentElement!
const chip = (host: ParentNode, text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('.chip')].find((b) => b.textContent.trim() === text)

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
  install()
})
afterEach(() => unmountAll(mounted))

describe('your bars', () => {
  it('sets a bar type from a quick pick, ticks it, and goes back to the standard bars', () => {
    const host = open()
    expect(host.querySelector('h3')!.textContent).toBe('Your bars')
    expect(buttonIn(host, 'Back to the standard bars')).toBeUndefined()
    expect(host.querySelector('.seg')).toBeNull() // no exercise in the other unit: no switch
    expect(host.querySelector('.gym-of-list')).toBeNull() // no gyms: the lists are simply yours
    const oly = block(host, 'Olympic barbell (kg)')
    const pick = chip(oly, '15 kg')!
    expect(pick.getAttribute('aria-label')).toContain('Olympic barbell')
    interact(() => pick.click())
    expect(S().barDefaults).toEqual({ kg: { 'olympic barbell': 15 } })
    expect(chip(oly, '15 kg')!.classList.contains('on')).toBe(true)
    expect(chip(oly, '15 kg')!.getAttribute('aria-pressed')).toBe('true')
    expect(oly.querySelector('input')!.value).toBe('15')
    interact(() => buttonIn(host, 'Back to the standard bars')!.click())
    expect(S().barDefaults).toBeUndefined()
    expect(buttonIn(host, 'Back to the standard bars')).toBeUndefined()
  })

  it('steps a bar by the unit’s step', () => {
    const host = open()
    const bar = block(host, 'Barbell (kg)')
    interact(() => bar.querySelector<HTMLElement>('[aria-label*=": Decrease"]')!.click())
    expect(barTypeWeight(S(), 'barbell')).toBe(17.5)
  })

  it('offers the other unit’s list while an exercise is in it', () => {
    install({ exUnit: { '0043': { unit: 'lb', _ts: 1 } } })
    const host = open()
    const lb = [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === 'lb')!
    interact(() => lb.click())
    expect(block(host, 'Barbell (lb)')).toBeTruthy()
    interact(() => chip(block(host, 'Barbell (lb)'), '35 lb')!.click())
    expect(S().barDefaults?.lb).toEqual({ barbell: 35 })
    expect(S().unit).toBe('kg')
  })

  it('names the gym the list is for and copies another gym’s', () => {
    install({
      equipProfiles: [
        { id: 'home', name: 'Home', equipment: [] },
        { id: 'big', name: 'Big gym', equipment: [], barDefaults: { kg: { barbell: 15 } } },
      ],
      activeEquipId: 'home',
    })
    const host = open()
    expect(host.querySelector('.gym-of-list')!.textContent).toContain('At Home')
    interact(() => buttonIn(host, 'Copy from Big gym')!.click())
    const confirm = mountTopSheet(mounted)
    expect(confirm.textContent).toContain('This replaces the list at Home.')
    interact(() => buttonIn(confirm, 'Copy')!.click())
    expect(barTypeWeight(S(), 'barbell')).toBe(15)
    expect(useUI.getState().toastMsg).toBe('Copied from Big gym')
  })
})
