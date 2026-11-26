// @vitest-environment happy-dom
// The plate-loading editor (barWeightSheet, Solid since B3) writes S.loadKind and S.barWeights the
// way lib/plates.ts reads them: a load kind is stamped with the time it was set, the way back to the
// default included, so the last change wins a sync (lib/sync-merge.ts). Moved from sheets.plates and
// sheets.ex-unit tests (migration-plan.md, B3).
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { requiredTestValue } from '../../../test-required.ts'
import { useStore, DEF } from '../../../store/useStore.ts'
import { useUI } from '../../../store/useUI.ts'
import { EXIDX } from '../../../lib/exercises.ts'
import { loadKindFor, baseWeightFor } from '../../../lib/plates.ts'
import { barWeightFor } from '../../../lib/bar.ts'
import { withExUnit } from '../../../lib/ex-unit.ts'
import { interact, type TestRoot } from '../../../test-mount.ts'
import { barWeightSheet } from '../BarWeightSheet.solid.tsx'
import { barDefaultsSheet } from '../BarDefaultsSheet.solid.tsx'
import { mountTopSheet, unmountAll } from '../top-sheet.test-util.ts'

const SQUAT = '0043' // barbell
const COCOONS = '0260' // body weight
const LEG_PRESS = EXIDX['0585']
  ? '0585'
  : requiredTestValue(Object.values(EXIDX).find((e) => e.eq === 'leverage machine')).id
const DUMBBELL = requiredTestValue(Object.values(EXIDX).find((e) => e.eq === 'dumbbell')).id

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const stamped = (kind: string | null) => ({ kind, _ts: expect.any(Number) })
const segButton = (host: ParentNode | null, text: string) =>
  [...requiredTestValue(host).querySelectorAll<HTMLButtonElement>('.seg button')].find(
    (b) => b.textContent.trim() === text,
  )
const button = (host: ParentNode | null, text: string) =>
  [...requiredTestValue(host).querySelectorAll('button')].find((b) => b.textContent.trim() === text)
// A labelled Stepper is .stp-w > .stp-l (label) + .stp (Decrease, value input, Increase).
const stepperOf = (host: ParentNode | null, label: string) =>
  [...requiredTestValue(host).querySelectorAll<HTMLElement>('.stp-w')].find(
    (el) => el.querySelector<HTMLElement>('.stp-l')?.textContent.trim() === label,
  )
const valueOf = (st: HTMLElement | undefined) => requiredTestValue(requiredTestValue(st).querySelector('input')).value
const dec = (st: HTMLElement | undefined) =>
  requiredTestValue(st).querySelector<HTMLElement>('[aria-label*=": Decrease"]')
const inc = (st: HTMLElement | undefined) =>
  requiredTestValue(st).querySelector<HTMLElement>('[aria-label*=": Increase"]')

describe('plate loading editor', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'lb' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => unmountAll(mounted))

  it('the exercises used here are what the test assumes', () => {
    expect(EXIDX[SQUAT].eq).toBe('barbell')
    expect(EXIDX[LEG_PRESS].eq).toBe('leverage machine')
    expect(EXIDX[COCOONS].eq).toBe('body weight')
    expect(EXIDX[DUMBBELL].eq).toBe('dumbbell')
  })

  it('the editor derives its default from the same config the workout rows use', () => {
    // A body-weight exercise a routine runs as a weighted lift (bodyweight: false): the rows
    // show no line, so the editor must show Off — and picking Single stack must stick.
    interact(() => barWeightSheet(COCOONS, { id: COCOONS, bodyweight: false }))
    const host = mountTopSheet(mounted)
    expect(requiredTestValue(segButton(host, 'Off')).classList.contains('on')).toBe(true)
    interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[COCOONS]).toEqual(stamped('single'))
    // Without a config the equipment decides: body weight → single stack by default.
    useStore.setState((s) => ({ S: { ...s.S, loadKind: {} } }))
    interact(() => barWeightSheet(COCOONS))
    const host2 = mountTopSheet(mounted)
    expect(requiredTestValue(segButton(host2, 'Single stack')).classList.contains('on')).toBe(true)
  })

  it('a pick the equipment alone cannot settle is stored, not read back as the default', () => {
    // The exercise-detail sheet has no routine config, so it cannot know whether the routine logs
    // this body-weight exercise as added weight ('single') or as a plain total ('none') — the two
    // readings of the bodyweight flag disagree. The segment shows the body-weight default, and
    // tapping it used to match the cfg-less default and delete the key: the pick stored nothing
    // and the rows of a bodyweight:false routine went on showing no plate line at all.
    interact(() => barWeightSheet(COCOONS))
    const host = mountTopSheet(mounted)
    expect(requiredTestValue(segButton(host, 'Single stack')).classList.contains('on')).toBe(true)
    interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[COCOONS]).toEqual(stamped('single'))
    expect(loadKindFor(S(), { id: COCOONS, bodyweight: false })).toBe('single')
    // 'Off' is the other reading's default and is stored just the same.
    interact(() => requiredTestValue(segButton(host, 'Off')).click())
    expect(S().loadKind[COCOONS]).toEqual(stamped('none'))
  })

  it('a dumbbell still stores no kind of its own for the one its equipment already implies', () => {
    // The two readings of the bodyweight flag differ for a dumbbell too ('single' as added
    // weight, 'none' as a plain loaded lift), but the cfg-less default — 'none' — is what a
    // dumbbell row derives, so the segment and the rows already agree and the pick is only
    // restating it. Storing it would freeze 'none' onto the exercise everywhere and override the
    // 'single' an entry with bodyweight: true derives, with no way left to take it off: the pick
    // puts the exercise back on its equipment's (a stamped null) instead.
    interact(() => barWeightSheet(DUMBBELL))
    const host = mountTopSheet(mounted)
    expect(requiredTestValue(segButton(host, 'Off')).classList.contains('on')).toBe(true)
    interact(() => requiredTestValue(segButton(host, 'Off')).click())
    expect(S().loadKind[DUMBBELL]).toEqual(stamped(null))
    expect(loadKindFor(S(), { id: DUMBBELL, bodyweight: true })).toBe('single')
  })

  it('a barbell defaults to per side and stores nothing until you pick something else', () => {
    interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet(mounted)
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Plate loading')
    expect(requiredTestValue(segButton(host, 'Per side')).classList.contains('on')).toBe(true)
    expect(S().loadKind).toEqual({})
    interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[SQUAT]).toEqual(stamped('single'))
    interact(() => requiredTestValue(segButton(host, 'Per side')).click())
    // Back to what the equipment implies: a stamped null, not a dropped key, so the way back
    // wins a sync against the other device's older 'single' instead of losing to it.
    expect(S().loadKind[SQUAT]).toEqual(stamped(null))
    expect(requiredTestValue(segButton(host, 'Per side')).classList.contains('on')).toBe(true)
    interact(() => requiredTestValue(segButton(host, 'Off')).click())
    expect(S().loadKind[SQUAT]).toEqual(stamped('none'))
    expect(host.textContent).toContain('No plate line under the sets.')
  })

  it('"No bar" is an explicit 0 in barWeights; off again deletes it', () => {
    interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet(mounted)
    const sw = host.querySelector<HTMLInputElement>('.switch, [role="switch"], input[type="checkbox"]')
    expect(sw).toBeTruthy()
    interact(() => requiredTestValue(sw).click())
    expect(S().barWeights[SQUAT]).toBe(0)
    expect(host.textContent).toContain('Plates are counted from 0')
    expect(host.textContent).not.toContain('Bar (lb)') // the stepper is gone while there is no bar
    interact(() =>
      requiredTestValue(
        host.querySelector<HTMLInputElement>('.switch, [role="switch"], input[type="checkbox"]'),
      ).click(),
    )
    expect(S().barWeights[SQUAT]).toBeUndefined()
  })

  it('the bar stepper writes the override; stepping to 0 falls back to the default', () => {
    interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet(mounted)
    const st = stepperOf(host, 'Bar (lb)')
    expect(st).toBeTruthy()
    expect(valueOf(st)).toBe('45')
    interact(() => requiredTestValue(inc(st)).click())
    expect(S().barWeights[SQUAT]).toBe(47.5)
    for (let i = 0; i < 19; i++) interact(() => requiredTestValue(dec(stepperOf(host, 'Bar (lb)'))).click())
    expect(S().barWeights[SQUAT]).toBeUndefined()
    expect(valueOf(stepperOf(host, 'Bar (lb)'))).toBe('45')
    expect(host.textContent).toContain('Default for this bar type.')
  })

  it('a machine can be made a single stack with its own base weight', () => {
    interact(() => barWeightSheet(LEG_PRESS))
    const host = mountTopSheet(mounted)
    expect(requiredTestValue(segButton(host, 'Off')).classList.contains('on')).toBe(true)
    interact(() => requiredTestValue(segButton(host, 'Single stack')).click())
    expect(S().loadKind[LEG_PRESS]).toEqual(stamped('single'))
    const st = stepperOf(host, 'Base weight (lb)')
    expect(st).toBeTruthy()
    expect(host.textContent).not.toContain('No bar')
    expect(valueOf(st)).toBe('0')
    interact(() => requiredTestValue(inc(st)).click())
    expect(S().barWeights[LEG_PRESS]).toBe(2.5)
  })
})

// Discord: "Add short olympic bar (15kg)". Quick picks in the editor, and one bar per type for the
// whole profile (S.barDefaults) that every exercise without its own bar follows.
describe('your bars', () => {
  const OLY = requiredTestValue(Object.values(EXIDX).find((e) => e.eq === 'olympic barbell')).id
  const chip = (root: ParentNode | null, text: string) =>
    [...requiredTestValue(root).querySelectorAll<HTMLElement>('.chip')].find((b) => b.textContent.trim() === text)
  const block = (host: ParentNode | null, label: string) =>
    requiredTestValue(requiredTestValue(stepperOf(host, label)).closest('.cfgrow')).parentElement
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'lb' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => unmountAll(mounted))

  it("the editor has quick picks; the type's own weight takes the override off again", () => {
    interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet(mounted)
    expect(['45 lb', '35 lb', '25 lb', '15 lb'].every((t) => chip(host, t))).toBe(true)
    expect(requiredTestValue(chip(host, '45 lb')).classList.contains('on')).toBe(true)
    interact(() => requiredTestValue(chip(host, '35 lb')).click())
    expect(S().barWeights[SQUAT]).toBe(35)
    expect(valueOf(stepperOf(host, 'Bar (lb)'))).toBe('35')
    interact(() => requiredTestValue(chip(host, '45 lb')).click())
    expect(S().barWeights[SQUAT]).toBeUndefined()
  })

  it('the editor opens Your bars', () => {
    interact(() => barWeightSheet(SQUAT))
    const host = mountTopSheet(mounted)
    const row = [...requiredTestValue(host).querySelectorAll<HTMLElement>('.lrow')].find((r) =>
      r.textContent.includes('Your bars'),
    )
    expect(row).toBeTruthy()
    interact(() => requiredTestValue(row).click())
    expect(useUI.getState().sheets).toHaveLength(2)
    expect(requiredTestValue(mountTopSheet(mounted).querySelector<HTMLElement>('h3')).textContent).toBe('Your bars')
  })

  it('a bar set once in Your bars is what every exercise of the type starts from', () => {
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
    interact(() => barDefaultsSheet())
    const host = mountTopSheet(mounted)
    expect(host.textContent).not.toContain('Back to the standard bars')
    interact(() => requiredTestValue(chip(block(host, 'Olympic barbell (kg)'), '15 kg')).click())
    expect(S().barDefaults).toEqual({ kg: { 'olympic barbell': 15 } })
    expect(barWeightFor(S(), OLY)).toBe(15)
    expect(baseWeightFor(S(), OLY)).toBe(15)
    expect(barWeightFor(S(), SQUAT)).toBe(20) // a plain "barbell" is its own type
    expect(valueOf(stepperOf(host, 'Olympic barbell (kg)'))).toBe('15')

    interact(() => barWeightSheet(OLY))
    const ed = mountTopSheet(mounted)
    expect(valueOf(stepperOf(ed, 'Bar (kg)'))).toBe('15')
    expect(requiredTestValue(chip(ed, '15 kg')).classList.contains('on')).toBe(true)
    expect(ed.textContent).toContain('Your bar for this type, set in Your bars.')
    interact(() => requiredTestValue(chip(ed, '20 kg')).click()) // this one exercise on a full bar
    expect(S().barWeights[OLY]).toBe(20)
    expect(ed.textContent).toContain('Set to 0 to go back to the default (15 kg).')

    interact(() => requiredTestValue(button(host, 'Back to the standard bars')).click())
    expect(S().barDefaults).toBeUndefined()
    expect(barWeightFor({ ...S(), barWeights: {} }, OLY)).toBe(20)
  })
})

// #657: an exercise pinned to lb shows its bar in lb and stores one of its own in kg.
describe('the exercise’s weight unit', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => unmountAll(mounted))

  it('the bar of a pinned barbell is the 45 lb one, and one of its own is stored in kg', () => {
    const BENCH = '0025' // barbell bench press
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, BENCH, 'lb', 1) } })
    interact(() => barWeightSheet(BENCH, { id: BENCH }))
    const host = mountTopSheet(mounted)
    expect(valueOf(stepperOf(host, 'Bar (lb)'))).toBe('45')
    interact(() => requiredTestValue(button(host, '35 lb')).click())
    expect(S().barWeights[BENCH]).toBe(15.8757)
    expect(valueOf(stepperOf(host, 'Bar (lb)'))).toBe('35')
  })
})
