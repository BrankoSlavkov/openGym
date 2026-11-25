import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vite-plus/test'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { bindUI } from './components/ui.tsx'
import { customExSheet, exerciseDetailSheet } from './sheets.tsx'
import { CATALOGUE, registerCustom, searchExercises } from './lib/exercises.ts'
import { registerExerciseAliases } from './lib/exercise-aliases.ts'

bindUI(useUI)
let root: import('react-dom/client').Root, host: HTMLElementTagNameMap['div']
beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  useUI.setState({ sheets: [], toastMsg: '' })
  registerCustom([])
  registerExerciseAliases({}, {})
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  registerCustom([])
  registerExerciseAliases({}, {})
})
const render = () =>
  act(() =>
    root.render(
      requiredTestValue(useUI
        .getState()
        .sheets.at(-1))
        .render(() => {}),
    ),
  )
const type = (el: { dispatchEvent: (arg0: Event) => void }, value: string) =>
  act(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')).set).call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
const field = () => host.querySelector<HTMLInputElement>('input[aria-describedby]')
const click = (text: string) =>
  act(() => requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)).click())

const link = () => host.querySelector<HTMLElement>('.exalias-link')
const openNames = () => act(() => requiredTestValue(link()).click())

it('stays one quiet line until asked: no field on the detail sheet, "Add another name" opens it (#624)', () => {
  exerciseDetailSheet(requiredTestValue(CATALOGUE.find((e) => e.id === '1162')))
  void render()
  expect(field()).toBeNull()
  expect(requiredTestValue(link()).textContent.trim()).toBe('Add another name')
  void openNames()
  expect(requiredTestValue(host.querySelector<HTMLElement>('label[for="' + requiredTestValue(field()).id + '"]')).textContent).toBe('Other names')
  expect(document.activeElement).toBe(field())
})
it('saves, reopens and clears built-in aliases without creating a custom exercise or touching history', () => {
  const ex = CATALOGUE.find((e) => e.id === '1162')
  const before = structuredClone(useStore.getState().S)
  exerciseDetailSheet(requiredTestValue(ex))
  void render()
  void openNames()
  type(requiredTestValue(field()), ' OHP, Military press, ohp ')
  void click('Save names')
  expect(useStore.getState().S.exAliases[requiredTestValue(ex).id]).toEqual(['OHP', 'Military press'])
  expect(useStore.getState().S.customEx).toEqual([])
  expect(useStore.getState().S.workouts).toEqual(before.workouts)
  // Saved, it folds back into one line that says what it is called.
  expect(field()).toBeNull()
  expect(requiredTestValue(link()).textContent.trim()).toBe('Also called OHP, Military press')
  exerciseDetailSheet(requiredTestValue(ex))
  void render()
  void openNames()
  expect(requiredTestValue(field()).value).toBe('OHP, Military press')
  type(requiredTestValue(field()), '')
  void click('Save names')
  expect(useStore.getState().S.exAliases[requiredTestValue(ex).id]).toEqual([])
})
it('edits custom aliases and preserves its media, name and identity', () => {
  const ex = {
    id: 'c1',
    n: 'My press',
    bp: 'shoulders',
    eq: 'barbell',
    custom: true,
    aliases: ['Old name'],
    url: 'https://example.com/demo',
  } satisfies Parameters<typeof customExSheet>[0]
  useStore.setState((s) => ({ S: { ...s.S, customEx: [ex] } }))
  registerCustom([ex])
  customExSheet(ex)
  void render()
  expect(field()).toBeNull()
  expect(requiredTestValue(link()).textContent.trim()).toBe('Also called Old name')
  void openNames()
  expect(requiredTestValue(field()).value).toBe('Old name')
  type(requiredTestValue(field()), 'Viking lift')
  void click('Save')
  const saved = useStore.getState().S.customEx[0]
  expect(saved).toMatchObject({ id: ex.id, n: ex.n, url: ex.url, aliases: ['Viking lift'] })
  expect(searchExercises([saved], 'Viking lift')).toEqual([saved])
})
it('a custom exercise saved without opening the field keeps the names it had', () => {
  const ex = { id: 'c1', n: 'My press', bp: 'shoulders', eq: 'barbell', custom: true, aliases: ['Old name'] } satisfies Parameters<typeof customExSheet>[0]
  useStore.setState((s) => ({ S: { ...s.S, customEx: [ex] } }))
  registerCustom([ex])
  customExSheet(ex)
  void render()
  void click('Save')
  expect(useStore.getState().S.customEx[0].aliases).toEqual(['Old name'])
})
it('leaves unsaved edits out of state', () => {
  exerciseDetailSheet(requiredTestValue(CATALOGUE.find((e) => e.id === '1162')))
  void render()
  void openNames()
  type(requiredTestValue(field()), 'Unsaved name')
  expect(useStore.getState().S.exAliases).toEqual({})
})
it('picks which name the exercise is shown by, and back to its own (#903)', () => {
  const ex = CATALOGUE.find((e) => e.id === '1162')
  exerciseDetailSheet(requiredTestValue(ex))
  void render()
  expect(host.querySelector<HTMLElement>('[aria-label="Shown as"]')).toBeNull() // nothing to pick from yet
  void openNames()
  type(requiredTestValue(field()), 'OHP, Military press')
  void click('Save names')
  const chips = () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Shown as"] button')]
  expect(chips().map((b) => b.textContent)).toEqual([requiredTestValue(ex).n, 'OHP', 'Military press'])
  expect(chips()[0].getAttribute('aria-pressed')).toBe('true')
  void click('OHP')
  expect(useStore.getState().S.exShownName[requiredTestValue(ex).id]).toBe('OHP')
  expect(chips()[1].getAttribute('aria-pressed')).toBe('true')
  void click(requiredTestValue(ex).n)
  expect(useStore.getState().S.exShownName[requiredTestValue(ex).id]).toBeNull()
})
