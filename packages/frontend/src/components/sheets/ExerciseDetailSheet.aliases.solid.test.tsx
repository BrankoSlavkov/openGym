/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Other names of a built-in exercise, on its detail sheet (#624, #903). The editor is still React
// (ExerciseAliases.tsx), an island in the Solid sheet. (Moved from sheets.aliases.test.tsx; the
// custom exercise form's cases stay there.)
import { afterEach, beforeEach, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { bindUI } from '../ui.tsx'
import { CATALOGUE, registerCustom } from '../../lib/exercises.ts'
import { registerExerciseAliases } from '../../lib/exercise-aliases.ts'
import { requiredTestValue } from '../../test-required.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { exerciseDetailSheet } from './ExerciseDetailSheet.solid.tsx'
import { mountTopSheet, typeInto, unmountAll } from './top-sheet.test-util.ts'

bindUI(useUI)
const mounted: TestRoot[] = []
let host: HTMLElement
beforeEach(() => {
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  useUI.setState({ sheets: [], toastMsg: '' })
  registerCustom([])
  registerExerciseAliases({}, {})
})
afterEach(() => {
  unmountAll(mounted)
  registerCustom([])
  registerExerciseAliases({}, {})
})
const render = () => {
  host = mountTopSheet(mounted)
}
const type = (el: Element, value: string) => interact(() => typeInto(el, value))
const field = () => host.querySelector<HTMLInputElement>('input[aria-describedby]')
const click = (text: string) =>
  interact(() =>
    requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)).click(),
  )

const link = () => host.querySelector<HTMLElement>('.exalias-link')
const openNames = () => interact(() => requiredTestValue(link()).click())

it('stays one quiet line until asked: no field on the detail sheet, "Add another name" opens it (#624)', () => {
  exerciseDetailSheet(requiredTestValue(CATALOGUE.find((e) => e.id === '1162')))
  render()
  expect(field()).toBeNull()
  expect(requiredTestValue(link()).textContent.trim()).toBe('Add another name')
  openNames()
  expect(
    requiredTestValue(host.querySelector<HTMLElement>('label[for="' + requiredTestValue(field()).id + '"]'))
      .textContent,
  ).toBe('Other names')
  expect(document.activeElement).toBe(field())
})
it('saves, reopens and clears built-in aliases without creating a custom exercise or touching history', () => {
  const ex = CATALOGUE.find((e) => e.id === '1162')
  const before = structuredClone(useStore.getState().S)
  exerciseDetailSheet(requiredTestValue(ex))
  render()
  openNames()
  type(requiredTestValue(field()), ' OHP, Military press, ohp ')
  click('Save names')
  expect(useStore.getState().S.exAliases[requiredTestValue(ex).id]).toEqual(['OHP', 'Military press'])
  expect(useStore.getState().S.customEx).toEqual([])
  expect(useStore.getState().S.workouts).toEqual(before.workouts)
  // Saved, it folds back into one line that says what it is called.
  expect(field()).toBeNull()
  expect(requiredTestValue(link()).textContent.trim()).toBe('Also called OHP, Military press')
  exerciseDetailSheet(requiredTestValue(ex))
  render()
  openNames()
  expect(requiredTestValue(field()).value).toBe('OHP, Military press')
  type(requiredTestValue(field()), '')
  click('Save names')
  expect(useStore.getState().S.exAliases[requiredTestValue(ex).id]).toEqual([])
})
it('leaves unsaved edits out of state', () => {
  exerciseDetailSheet(requiredTestValue(CATALOGUE.find((e) => e.id === '1162')))
  render()
  openNames()
  type(requiredTestValue(field()), 'Unsaved name')
  expect(useStore.getState().S.exAliases).toEqual({})
})
it('picks which name the exercise is shown by, and back to its own (#903)', () => {
  const ex = CATALOGUE.find((e) => e.id === '1162')
  exerciseDetailSheet(requiredTestValue(ex))
  render()
  expect(host.querySelector<HTMLElement>('[aria-label="Shown as"]')).toBeNull() // nothing to pick from yet
  openNames()
  type(requiredTestValue(field()), 'OHP, Military press')
  click('Save names')
  const chips = () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Shown as"] button')]
  expect(chips().map((b) => b.textContent)).toEqual([requiredTestValue(ex).n, 'OHP', 'Military press'])
  expect(chips()[0].getAttribute('aria-pressed')).toBe('true')
  click('OHP')
  expect(useStore.getState().S.exShownName[requiredTestValue(ex).id]).toBe('OHP')
  expect(chips()[1].getAttribute('aria-pressed')).toBe('true')
  click(requiredTestValue(ex).n)
  expect(useStore.getState().S.exShownName[requiredTestValue(ex).id]).toBeNull()
})
