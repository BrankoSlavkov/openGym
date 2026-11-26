import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// QA C10. Since the muscles of a custom exercise are stored in the map's order (83b2a14), the
// one-word target `tg` was silently taken from the sorted list: a hip thrust with Traps as an
// extra primary became a "Traps" exercise in the library, the picker and the Muscles view, and
// tap order no longer let the user correct it. The target is the primary picked first; an edit
// keeps the old target while it is still a primary.
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { EXIDX, registerCustom } from '../../lib/exercises.ts'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { bindUI } from '../ui.tsx'
import { customExSheet } from '../../sheets.tsx'
import type { CustomExercise } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import { sheetNode } from './top-sheet.test-util.ts'

beforeAll(() => loadSolidSheets())

bindUI(useUI) // the multi-select rows open their sheet through the shared controls

const mounted: TestRoot[] = []
const S = () => useStore.getState().S

// Renders whatever sheet is on top and returns its host element.
function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
function type(el: HTMLInputElement|null, value: string) {
  requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
  ;requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}
const byText = (host: HTMLDivElement, sel: string, text: string) => [...host.querySelectorAll<HTMLElement>(sel)].find((e) => e.textContent.trim() === text)
const click = (host: HTMLDivElement, sel: string, text: string) => {
  const el = byText(host, sel, text)
  if (!el) throw new Error(`nothing with text "${text}"`)
  void interact(() => el.click())
}
// The form's multi-select rows open a nested sheet; tap the given labels there, in order, then Done.
function pickMuscles(form: HTMLDivElement, rowTitle: string, labels: string[]) {
  const row = [...form.querySelectorAll<HTMLElement>('.lrow')].find((e) => e.textContent.includes(rowTitle))
  void interact(() => requiredTestValue(row).click())
  const sub = renderTop()
  for (const l of labels) click(sub, 'button', l)
  click(sub, 'button', 'Done')
}
const custom = (over: Partial<CustomExercise> = {}): CustomExercise => ({
  id: 'cqa1',
  n: 'QA Custom Thrust',
  bp: 'upper legs',
  eq: 'barbell',
  custom: true,
  desc: '',
  tg: 'gluteal',
  sm: ['forearm', 'hip-flexors'],
  primaries: ['gluteal'],
  secondaries: ['forearm', 'hip-flexors'],
  muscleGroups: ['gluteal', 'forearm', 'hip-flexors'],
  ...over,
})
function seed(ex: CustomExercise) {
  useStore.setState((s) => ({ S: { ...s.S, customEx: [ex] } }))
  registerCustom([ex])
}

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  registerCustom([])
  document.body.innerHTML = ''
})

afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
  registerCustom([])
})

describe('custom exercise target (QA C10)', () => {
  it('is the primary tapped first, while the stored list keeps the map order', () => {
    customExSheet(null)
    const form = renderTop()
    interact(() => type(form.querySelector<HTMLInputElement>('input.input'), 'QA Hip Thrust Pull'))
    click(form, '.chip', 'upper legs')
    click(form, '.chip', 'barbell')
    pickMuscles(form, 'Primary muscle groups', ['Hamstrings', 'Glutes', 'Traps'])
    click(form, 'button', 'Create exercise')
    const c = S().customEx.find((x) => x.n === 'QA Hip Thrust Pull')
    expect(requiredTestValue(c).primaries).toEqual(['trapezius', 'gluteal', 'hamstring'])
    expect(requiredTestValue(c).tg).toBe('hamstring')
    expect(requiredTestValue(c).muscleGroups).toEqual(['trapezius', 'gluteal', 'hamstring'])
  })

  it('survives an edit that adds a primary higher up the body', () => {
    const ex = custom({
      tg: 'hamstring',
      primaries: ['gluteal', 'hamstring'],
      secondaries: [],
      sm: [],
      muscleGroups: ['gluteal', 'hamstring'],
    })
    seed(ex)
    customExSheet(EXIDX[ex.id] as CustomExercise)
    const form = renderTop()
    pickMuscles(form, 'Primary muscle groups', ['Traps'])
    click(form, 'button', 'Save')
    const c = S().customEx[0]
    expect(c.primaries).toEqual(['trapezius', 'gluteal', 'hamstring'])
    expect(c.tg).toBe('hamstring')
  })

  it('moves to another primary only when the old target is dropped', () => {
    const ex = custom({
      tg: 'hamstring',
      primaries: ['gluteal', 'hamstring'],
      secondaries: [],
      sm: [],
      muscleGroups: ['gluteal', 'hamstring'],
    })
    seed(ex)
    customExSheet(EXIDX[ex.id] as CustomExercise)
    const form = renderTop()
    pickMuscles(form, 'Primary muscle groups', ['Hamstrings']) // untick it
    click(form, 'button', 'Save')
    const c = S().customEx[0]
    expect(c.primaries).toEqual(['gluteal'])
    expect(c.tg).toBe('gluteal')
  })

  // Dropping the target used to hand it to the head of the map-sorted list, which is where C10
  // started: an upper-legs exercise read "Traps · barbell" again the moment its target went away.
  it('hands a dropped target to the primary tapped in this sheet, not to the topmost muscle', () => {
    const ex = custom({
      tg: 'hamstring',
      primaries: ['trapezius', 'gluteal', 'hamstring'],
      secondaries: ['forearm'],
      sm: ['forearm'],
      muscleGroups: ['trapezius', 'gluteal', 'hamstring', 'forearm'],
    })
    seed(ex)
    customExSheet(EXIDX[ex.id] as CustomExercise)
    const form = renderTop()
    pickMuscles(form, 'Primary muscle groups', ['Hamstrings', 'Quads']) // untick the target, tap another
    click(form, 'button', 'Save')
    const c = S().customEx[0]
    expect(c.primaries).toEqual(['trapezius', 'gluteal', 'quadriceps'])
    expect(c.tg).toBe('quadriceps')
  })

  // Tapping the same chip twice leaves the selection as it was, so it says nothing about what the
  // user wants the target to be — the muscle actually added does.
  it('ignores a primary that was tapped on and off again', () => {
    const ex = custom({
      tg: 'hamstring',
      primaries: ['trapezius', 'hamstring'],
      secondaries: [],
      sm: [],
      muscleGroups: ['trapezius', 'hamstring'],
    })
    seed(ex)
    customExSheet(EXIDX[ex.id] as CustomExercise)
    const form = renderTop()
    pickMuscles(form, 'Primary muscle groups', ['Hamstrings', 'Chest', 'Chest', 'Glutes'])
    click(form, 'button', 'Save')
    const c = S().customEx[0]
    expect(c.primaries).toEqual(['trapezius', 'gluteal'])
    expect(c.tg).toBe('gluteal')
  })
})
