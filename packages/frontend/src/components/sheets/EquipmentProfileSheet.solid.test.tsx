// @vitest-environment happy-dom
// An equipment profile (Solid since B3): a new one takes its name, the ticked kit and becomes the
// active gym when there is none; an edit renames it, and machines picked one sheet deeper are saved
// with it, while a profile saved without opening them keeps its machines as they were.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, interactAsync, type TestRoot } from '../../test-mount.ts'
import { equipmentProfileSheet } from './EquipmentProfileSheet.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const install = (extra: Partial<ProfileState> = {}) =>
  useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), ...extra }, user: null })
const chip = (host: ParentNode, text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('.chips > .chip')].find((b) => b.textContent === text)
beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
  install({ equipProfiles: [], activeEquipId: null })
})
afterEach(() => unmountAll(mounted))

describe('equipment profile sheet', () => {
  it('creates a profile with its name and kit, active when it is the first', () => {
    equipmentProfileSheet(null)
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe('New equipment profile')
    expect(host.textContent).toContain('It starts with the plates, dumbbells and bars you have set now.')
    interact(() => buttonIn(host, 'Save')!.click()) // no name: nothing happens
    expect(S().equipProfiles).toEqual([])
    interact(() => typeInto(host.querySelector('input[placeholder="Profile name"]'), '  Garage '))
    const bench = chip(host, 'bench')!
    interact(() => bench.click())
    expect(bench.classList.contains('on')).toBe(true)
    interact(() => buttonIn(host, 'Save')!.click())
    const p = S().equipProfiles![0]!
    expect(p.name).toBe('Garage')
    expect(p.equipment).toEqual(['bench'])
    expect(S().activeEquipId).toBe(p.id)
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('renames a profile and saves the machines picked one sheet deeper', async () => {
    install({ equipProfiles: [{ id: 'g', name: 'Gym', equipment: ['barbell'], accV: 3 }], activeEquipId: 'g' })
    equipmentProfileSheet(S().equipProfiles![0])
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe('Edit profile')
    expect(chip(host, 'barbell')!.classList.contains('on')).toBe(true)
    // Your own kit is still React, in an island.
    await interactAsync(() => new Promise((r) => setTimeout(r, 0)))
    expect(host.querySelector('[data-kit]')).toBeTruthy()
    const machines = [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Machines'))!
    interact(() => machines.click())
    const picker = mountTopSheet(mounted)
    expect(picker.querySelector('h3')!.textContent).toBe('Which machines does Gym have?')
    interact(() => buttonIn(picker, 'Pick all')!.click())
    interact(() => buttonIn(picker, 'Clear all')!.click())
    interact(() =>
      [...picker.querySelectorAll<HTMLButtonElement>('.mk-card')]
        .find((c) => c.querySelector('.mk-n')?.textContent === 'Leg press')!
        .click(),
    )
    interact(() => buttonIn(picker, 'Save')!.click())
    expect(machines.textContent).toContain('1 machine')
    interact(() => typeInto(host.querySelector('input[placeholder="Profile name"]'), 'Big gym'))
    interact(() => buttonIn(host, 'Save')!.click())
    const p = S().equipProfiles![0]!
    expect(p.name).toBe('Big gym')
    expect(p.machines).toEqual(['leg-press'])
    expect(p.equipment).toContain('barbell')
  })

  it('keeps the machines as they were when they were not opened', () => {
    install({ equipProfiles: [{ id: 'g', name: 'Gym', equipment: ['barbell'], machines: ['leg-press'], accV: 3 }] })
    equipmentProfileSheet(S().equipProfiles![0])
    const host = mountTopSheet(mounted)
    interact(() => buttonIn(host, 'Save')!.click())
    expect(S().equipProfiles![0]!.machines).toEqual(['leg-press'])
  })
})
