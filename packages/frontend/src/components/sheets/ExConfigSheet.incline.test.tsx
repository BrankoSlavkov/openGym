import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// Discord: "the incline can only be modified while a workout is actively in progress". A
// treadmill's settings (the routine editor's exercise sheet) take an incline next to its minutes
// and speed, the same Stepper the workout rows use, and save it on the slot.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSheets } from './sheets-lazy.ts'
import { EXIDX, type MissingExercise } from '../../lib/exercises.ts'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.ts'
import type { CustomExercise, CatalogueExercise, EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSheets())

const TREADMILL = '2259' // walking on treadmill
const BIKE = '2138' // stationary bike run v. 3
const mounted: TestRoot[] = []
function open(ex: CustomExercise | CatalogueExercise | MissingExercise, existing?: EntryTarget) {
  useStore.setState({ S: structuredClone(DEF), user: null })
  const onSave = vi.fn()
  exConfigSheet(ex, existing, onSave, null, null)
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  const labels = () => [...host.querySelectorAll<HTMLElement>('.stp-l')].map((l) => l.textContent.trim())
  const field = (label: string | undefined) =>
    [...host.querySelectorAll<HTMLElement>('.stp-w')]
      .find((w) => w.querySelector<HTMLElement>('.stp-l')?.textContent === label)
      ?.querySelector<HTMLInputElement>('input.num')
  const type = (el: HTMLInputElement | null | undefined, value: string) =>
    interact(() => {
      requiredTestValue(
        requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set,
      ).call(el, value)
      requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
    })
  const save = () =>
    interact(() =>
      requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click(),
    )
  return { labels, field, type, save, onSave }
}

beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe("incline in a treadmill's settings (Discord)", () => {
  it('offers Incline next to Minutes and Speed and saves it on the slot', () => {
    const v = open(EXIDX[TREADMILL], { sets: 1, min: 30, speed: 5 })
    expect(v.labels()).toEqual(expect.arrayContaining(['Minutes', 'Incline (%)']))
    v.type(v.field('Incline (%)'), '7.3')
    v.save()
    expect(v.onSave.mock.calls[0][0]).toMatchObject({ sets: 1, min: 30, speed: 5, incline: 7.5 })
  })

  it('reopens with the saved incline, and a flat one leaves the key out', () => {
    const v = open(EXIDX[TREADMILL], { sets: 1, min: 30, speed: 5, incline: 6 })
    expect(requiredTestValue(v.field('Incline (%)')).value).toBe('6')
    v.type(v.field('Incline (%)'), '0')
    v.save()
    expect(v.onSave.mock.calls[0][0]).not.toHaveProperty('incline')
  })

  it('a bike has no incline to set', () => {
    const v = open(EXIDX[BIKE], { sets: 1, min: 30, speed: 20 })
    expect(v.labels()).not.toContain('Incline (%)')
    v.save()
    expect(v.onSave.mock.calls[0][0]).not.toHaveProperty('incline')
  })
})
