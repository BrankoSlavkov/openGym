import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// QA C9. Custom exercises and the newer exercise metadata name muscles by the map's ids. The
// picker row, the routine config sheet and the Muscles rows printed those ids ("gluteal",
// "forearm", "hip-flexors") where the detail sheet already said Glutes / Forearms / Hip flexors —
// and in German "forearm" stayed English, because only the display names have translations.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { EXIDX, registerCustom } from './lib/exercises.ts'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exercisePicker, exConfigSheet } from './sheets.ts'
import { createComponent } from 'solid-js'
import MuscleExplorer from './components/MuscleExplorer.tsx'
import type { CustomExercise } from './lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

beforeAll(() => loadSheets())

const mounted: TestRoot[] = []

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
function render(node: import('./test-mount.ts').Renderable) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
function type(el: HTMLInputElement | null, value: string) {
  requiredTestValue(
    requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set,
  ).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}
const rowFor = (host: HTMLDivElement, name: string) =>
  [...host.querySelectorAll<HTMLElement>('.item')].find((e) => e.textContent.includes(name))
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

describe('muscle names in the rows and tags (QA C9)', () => {
  it('picker row shows the display name, not the map id', () => {
    seed(custom())
    exercisePicker(vi.fn())
    const host = renderTop()
    interact(() => type(host.querySelector<HTMLInputElement>('input.input'), 'QA Custom'))
    expect(
      requiredTestValue(requiredTestValue(rowFor(host, 'QA Custom Thrust')).querySelector<HTMLElement>('.ss'))
        .textContent,
    ).toBe('Glutes · barbell')
  })

  it('config sheet tags read like the detail sheet, for a custom exercise and for power clean', () => {
    seed(custom())
    exConfigSheet(EXIDX.cqa1, null, vi.fn())
    const tags = (h: HTMLDivElement) => [...h.querySelectorAll<HTMLElement>('.tag')].map((e) => e.textContent.trim())
    expect(tags(renderTop())).toEqual(['barbell', 'upper legs', 'Glutes 56%', 'Forearms 22%', 'Hip flexors 22%'])
    // #207 Olympic lifts list their secondaries as map ids ('forearm', 'deltoids').
    exConfigSheet(EXIDX['0648'], null, vi.fn())
    expect(tags(renderTop())).toEqual(['barbell', 'full body', 'Quads 16%', 'Glutes 16%', 'Other 69%'])
  })

  // The dataset's cardio target "cardiovascular system" is both a map id and a translated key
  // of its own. Routing it through MUSCLE_NAME must not cost it its translation: the 29
  // built-in cardio exercises read "Herz-Kreislauf" in German, never "Cardiovascular system".
  // (Marching on the spot, since burpees count reps now, #717.)

  it('Muscles explorer row names the target the same way', () => {
    seed(custom())
    const host = render(() => createComponent(MuscleExplorer, { onDetail: vi.fn(), onPlan: vi.fn() }))
    const chip = [...host.querySelectorAll<HTMLElement>('.chip[aria-pressed]')].find((e) =>
      e.textContent.startsWith('Glutes'),
    )
    void interact(() => requiredTestValue(chip).click())
    interact(() => type(host.querySelector<HTMLInputElement>('.search input'), 'QA Custom'))
    expect(
      requiredTestValue(requiredTestValue(rowFor(host, 'QA Custom Thrust')).querySelector<HTMLElement>('.ss'))
        .textContent,
    ).toBe('Primary target · Glutes · barbell')
  })
})
