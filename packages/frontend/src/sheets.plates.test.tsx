import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// The plate-loading editor (barWeightSheet) and the plate inventory sheet write S.loadKind,
// S.barWeights and S.plates the way lib/plates.ts reads them: a load kind and a unit's plate list
// are stamped with the time they were set, the way back to the default included, so the last
// change wins a sync (lib/sync-merge.ts).
import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore, DEF } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { barWeightSheet, plateInventorySheet, barDefaultsSheet, loadSolidSheets } from './sheets.tsx'
import { EXIDX } from './lib/exercises.ts'
import { loadKindFor, baseWeightFor } from './lib/plates.ts'
import { barWeightFor } from './lib/bar.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

// The Solid sheets load on first use; loaded ahead, they open in the same tick.
beforeAll(() => loadSolidSheets())

const SQUAT = '0043' // barbell
const COCOONS = '0260' // body weight
const LEG_PRESS = EXIDX['0585'] ? '0585' : requiredTestValue(Object.values(EXIDX).find((e) => e.eq === 'leverage machine')).id
const DUMBBELL = requiredTestValue(Object.values(EXIDX).find((e) => e.eq === 'dumbbell')).id

const mounted: TestRoot[] = []
function mountTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const S = () => useStore.getState().S
const stamped = (kind: string|null) => ({ kind, _ts: expect.any(Number) })
const segButton = (host: ParentNode | null, text: string) => [...requiredTestValue(host).querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent.trim() === text)
const button = (host: ParentNode | null, text: string) => [...requiredTestValue(host).querySelectorAll('button')].find((b) => b.textContent.trim() === text)
// A labelled Stepper is .stp-w > .stp-l (label) + .stp (Decrease, value input, Increase).
const stepperOf = (host: ParentNode | null, label: string) =>
  [...requiredTestValue(host).querySelectorAll<HTMLElement>('.stp-w')].find((el) => el.querySelector<HTMLElement>('.stp-l')?.textContent.trim() === label)
const valueOf = (st: HTMLElement|undefined) => requiredTestValue(requiredTestValue(st).querySelector('input')).value
const dec = (st: HTMLElement|undefined) => requiredTestValue(st).querySelector<HTMLElement>('[aria-label*=": Decrease"]')
const inc = (st: HTMLElement|undefined) => requiredTestValue(st).querySelector<HTMLElement>('[aria-label*=": Increase"]')

describe('plate loading editor', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'lb' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('the exercises used here are what the test assumes', () => {
    expect(EXIDX[SQUAT].eq).toBe('barbell')
    expect(EXIDX[LEG_PRESS].eq).toBe('leverage machine')
    expect(EXIDX[COCOONS].eq).toBe('body weight')
    expect(EXIDX[DUMBBELL].eq).toBe('dumbbell')
  })

  it('the editor derives its default from the same config the workout rows use', () => {
    // A body-weight exercise a routine runs as a weighted lift (bodyweight: false): the rows
    // show no line, so the editor must show Off — and picking Single stack must stick.
    void interact(() => barWeightSheet(COCOONS, { id: COCOONS, bodyweight: false }))
    const host = mountTopSheet()
    expect(requiredTestValue(segButton(host, 'Off')).classList.contains('on')).toBe(true)
    void interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[COCOONS]).toEqual(stamped('single'))
    // Without a config the equipment decides: body weight → single stack by default.
    useStore.setState((s) => ({ S: { ...s.S, loadKind: {} } }))
    void interact(() => barWeightSheet(COCOONS))
    const host2 = mountTopSheet()
    expect(requiredTestValue(segButton(host2, 'Single stack')).classList.contains('on')).toBe(true)
  })

  it('a pick the equipment alone cannot settle is stored, not read back as the default', () => {
    // The exercise-detail sheet has no routine config, so it cannot know whether the routine logs
    // this body-weight exercise as added weight ('single') or as a plain total ('none') — the two
    // readings of the bodyweight flag disagree. The segment shows the body-weight default, and
    // tapping it used to match the cfg-less default and delete the key: the pick stored nothing
    // and the rows of a bodyweight:false routine went on showing no plate line at all.
    void interact(() => barWeightSheet(COCOONS))
    const host = mountTopSheet()
    expect(requiredTestValue(segButton(host, 'Single stack')).classList.contains('on')).toBe(true)
    void interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[COCOONS]).toEqual(stamped('single'))
    expect(loadKindFor(S(), { id: COCOONS, bodyweight: false })).toBe('single')
    // 'Off' is the other reading's default and is stored just the same.
    void interact(() => requiredTestValue(segButton(host, 'Off')).click())
    expect(S().loadKind[COCOONS]).toEqual(stamped('none'))
  })

  it('a dumbbell still stores no kind of its own for the one its equipment already implies', () => {
    // The two readings of the bodyweight flag differ for a dumbbell too ('single' as added
    // weight, 'none' as a plain loaded lift), but the cfg-less default — 'none' — is what a
    // dumbbell row derives, so the segment and the rows already agree and the pick is only
    // restating it. Storing it would freeze 'none' onto the exercise everywhere and override the
    // 'single' an entry with bodyweight: true derives, with no way left to take it off: the pick
    // puts the exercise back on its equipment's (a stamped null) instead.
    void interact(() => barWeightSheet(DUMBBELL))
    const host = mountTopSheet()
    expect(requiredTestValue(segButton(host, 'Off')).classList.contains('on')).toBe(true)
    void interact(() => requiredTestValue(segButton(host, 'Off')).click())
    expect(S().loadKind[DUMBBELL]).toEqual(stamped(null))
    expect(loadKindFor(S(), { id: DUMBBELL, bodyweight: true })).toBe('single')
  })

  it('a barbell defaults to per side and stores nothing until you pick something else', () => {
    void interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Plate loading')
    expect(requiredTestValue(segButton(host, 'Per side')).classList.contains('on')).toBe(true)
    expect(S().loadKind).toEqual({})
    void interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[SQUAT]).toEqual(stamped('single'))
    void interact(() => requiredTestValue(segButton(host, 'Per side')).click())
    // Back to what the equipment implies: a stamped null, not a dropped key, so the way back
    // wins a sync against the other device's older 'single' instead of losing to it.
    expect(S().loadKind[SQUAT]).toEqual(stamped(null))
    expect(requiredTestValue(segButton(host, 'Per side')).classList.contains('on')).toBe(true)
    void interact(() => requiredTestValue(segButton(host, 'Off')).click())
    expect(S().loadKind[SQUAT]).toEqual(stamped('none'))
    expect(host.textContent).toContain('No plate line under the sets.')
  })

  it('"No bar" is an explicit 0 in barWeights; off again deletes it', () => {
    void interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet()
    const sw = host.querySelector<HTMLInputElement>('.switch, [role="switch"], input[type="checkbox"]')
    expect(sw).toBeTruthy()
    void interact(() => requiredTestValue(sw).click())
    expect(S().barWeights[SQUAT]).toBe(0)
    expect(host.textContent).toContain('Plates are counted from 0')
    expect(host.textContent).not.toContain('Bar (lb)') // the stepper is gone while there is no bar
    void interact(() => requiredTestValue(host.querySelector<HTMLInputElement>('.switch, [role="switch"], input[type="checkbox"]')).click())
    expect(S().barWeights[SQUAT]).toBeUndefined()
  })

  it('the bar stepper writes the override; stepping to 0 falls back to the default', () => {
    void interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet()
    const st = stepperOf(host, 'Bar (lb)')
    expect(st).toBeTruthy()
    expect(valueOf(st)).toBe('45')
    void interact(() => requiredTestValue(inc(st)).click())
    expect(S().barWeights[SQUAT]).toBe(47.5)
    for (let i = 0; i < 19; i++) void interact(() => requiredTestValue(dec(stepperOf(host, 'Bar (lb)'))).click())
    expect(S().barWeights[SQUAT]).toBeUndefined()
    expect(valueOf(stepperOf(host, 'Bar (lb)'))).toBe('45')
    expect(host.textContent).toContain('Default for this bar type.')
  })

  it('a machine can be made a single stack with its own base weight', () => {
    void interact(() => barWeightSheet(LEG_PRESS))
    const host = mountTopSheet()
    expect(requiredTestValue(segButton(host, 'Off')).classList.contains('on')).toBe(true)
    void interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[LEG_PRESS]).toEqual(stamped('single'))
    const st = stepperOf(host, 'Base weight (lb)')
    expect(st).toBeTruthy()
    expect(host.textContent).not.toContain('No bar')
    expect(valueOf(st)).toBe('0')
    void interact(() => requiredTestValue(inc(st)).click())
    expect(S().barWeights[LEG_PRESS]).toBe(2.5)
  })
})

describe('plate inventory sheet', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'lb' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('lists every lb size with the standard count; the first edit copies the set and changes one count', () => {
    void interact(() => plateInventorySheet())
    const host = mountTopSheet()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Plates')
    for (const w of ['45 lb', '35 lb', '25 lb', '15 lb', '10 lb', '5 lb', '2.5 lb', '1.25 lb'])
      expect(stepperOf(host, w), w).toBeTruthy()
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('6')
    expect(valueOf(stepperOf(host, '15 lb'))).toBe('0') // not in the standard set
    expect(requiredTestValue(stepperOf(host, '45 lb')).textContent).toContain('pairs')
    expect(S().plates).toEqual({})
    for (let i = 0; i < 5; i++) void interact(() => requiredTestValue(dec(stepperOf(host, '45 lb'))).click())
    expect(requiredTestValue(S().plates.lb)[45]).toBe(1)
    expect(requiredTestValue(S().plates.lb)[35]).toBe(6) // the rest of the standard set came along
    expect(requiredTestValue(S().plates.lb)[15]).toBeUndefined()
    expect(requiredTestValue(S().plates.lb)._ts).toEqual(expect.any(Number))
    void interact(() => requiredTestValue(inc(stepperOf(host, '15 lb'))).click())
    expect(requiredTestValue(S().plates.lb)[15]).toBe(1)
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('1')
    expect(S().plates.kg).toBeUndefined() // the other unit is untouched
    expect(host.textContent).toContain('Your own list for lb.')
  })

  it("takes a size of the gym's own and takes it out again (#886)", () => {
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
    void interact(() => plateInventorySheet())
    const host = mountTopSheet()
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Another size (kg)"]')
    interact(() => {
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
      requiredTestValue(set).call(input, '3')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    void interact(() => requiredTestValue(button(host, 'Add')).click())
    expect(requiredTestValue(S().plates.kg)[3]).toBe(6)
    expect(valueOf(stepperOf(host, '3 kg'))).toBe('6')
    expect(host.querySelector<HTMLElement>('[aria-label="Remove 20 kg"]')).toBeNull() // a usual size is counted down, not removed
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('[aria-label="Remove 3 kg"]')).click())
    expect(requiredTestValue(S().plates.kg)[3]).toBeUndefined()
    expect(stepperOf(host, '3 kg')).toBeUndefined()
  })

  it('"Back to the standard set" empties the unit\'s own list, stamped', () => {
    useStore.setState((s) => ({ S: { ...s.S, plates: { lb: { 45: 1, _ts: 5 }, kg: { 20: 2 } } } }))
    void interact(() => plateInventorySheet())
    const host = mountTopSheet()
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('1')
    void interact(() => requiredTestValue(button(host, 'Back to the standard set')).click())
    // A list with no sizes, not a deleted unit: the reset has to win a sync against the other
    // device's older list rather than get it back.
    expect(S().plates).toEqual({ lb: { _ts: expect.any(Number) }, kg: { 20: 2 } })
    expect(requiredTestValue(S().plates.lb)._ts).toBeGreaterThan(5)
    expect(button(host, 'Back to the standard set')).toBeUndefined()
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('6')
    expect(host.textContent).toContain('The standard set, plenty of each')
    // …and the next change starts from the standard set again.
    void interact(() => requiredTestValue(dec(stepperOf(host, '45 lb'))).click())
    expect(requiredTestValue(S().plates.lb)[45]).toBe(5)
    expect(requiredTestValue(S().plates.lb)[35]).toBe(6)
  })
})

// Discord: "Add short olympic bar (15kg)". Quick picks in the editor, and one bar per type for the
// whole profile (S.barDefaults) that every exercise without its own bar follows.
describe('your bars', () => {
  const OLY = requiredTestValue(Object.values(EXIDX).find((e) => e.eq === 'olympic barbell')).id
  const chip = (root: ParentNode | null, text: string) => [...requiredTestValue(root).querySelectorAll<HTMLElement>('.chip')].find((b) => b.textContent.trim() === text)
  const block = (host: ParentNode | null, label: string) => requiredTestValue(requiredTestValue(stepperOf(host, label)).closest('.cfgrow')).parentElement
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'lb' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it("the editor has quick picks; the type's own weight takes the override off again", () => {
    void interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet()
    expect(['45 lb', '35 lb', '25 lb', '15 lb'].every((t) => chip(host, t))).toBe(true)
    expect(requiredTestValue(chip(host, '45 lb')).classList.contains('on')).toBe(true)
    void interact(() => requiredTestValue(chip(host, '35 lb')).click())
    expect(S().barWeights[SQUAT]).toBe(35)
    expect(valueOf(stepperOf(host, 'Bar (lb)'))).toBe('35')
    void interact(() => requiredTestValue(chip(host, '45 lb')).click())
    expect(S().barWeights[SQUAT]).toBeUndefined()
  })

  it('the editor opens Your bars', () => {
    void interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet()
    const row = [...requiredTestValue(host).querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Your bars'))
    expect(row).toBeTruthy()
    void interact(() => requiredTestValue(row).click())
    expect(useUI.getState().sheets).toHaveLength(2)
    expect(requiredTestValue(mountTopSheet().querySelector<HTMLElement>('h3')).textContent).toBe('Your bars')
  })

  it('a bar set once in Your bars is what every exercise of the type starts from', () => {
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
    void interact(() => barDefaultsSheet())
    const host = mountTopSheet()
    expect(host.textContent).not.toContain('Back to the standard bars')
    void interact(() => requiredTestValue(chip(block(host, 'Olympic barbell (kg)'), '15 kg')).click())
    expect(S().barDefaults).toEqual({ kg: { 'olympic barbell': 15 } })
    expect(barWeightFor(S(), OLY)).toBe(15)
    expect(baseWeightFor(S(), OLY)).toBe(15)
    expect(barWeightFor(S(), SQUAT)).toBe(20) // a plain "barbell" is its own type
    expect(valueOf(stepperOf(host, 'Olympic barbell (kg)'))).toBe('15')

    void interact(() => barWeightSheet(OLY))
    const ed = mountTopSheet()
    expect(valueOf(stepperOf(ed, 'Bar (kg)'))).toBe('15')
    expect(requiredTestValue(chip(ed, '15 kg')).classList.contains('on')).toBe(true)
    expect(ed.textContent).toContain('Your bar for this type, set in Your bars.')
    void interact(() => requiredTestValue(chip(ed, '20 kg')).click()) // this one exercise on a full bar
    expect(S().barWeights[OLY]).toBe(20)
    expect(ed.textContent).toContain('Set to 0 to go back to the default (15 kg).')

    void interact(() => requiredTestValue(button(host, 'Back to the standard bars')).click())
    expect(S().barDefaults).toBeUndefined()
    expect(barWeightFor({ ...S(), barWeights: {} }, OLY)).toBe(20)
  })
})
