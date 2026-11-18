// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { bindUI } from './components/ui.tsx'
import { customExSheet, exerciseDetailSheet } from './sheets.tsx'
import { CATALOGUE, registerCustom, searchExercises } from './lib/exercises.ts'
import { registerExerciseAliases } from './lib/exercise-aliases.ts'

bindUI(useUI)
let root, host
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  useUI.setState({ sheets: [], toastMsg: '' })
  registerCustom([])
  registerExerciseAliases({})
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  registerCustom([])
  registerExerciseAliases({})
})
const render = () =>
  act(() =>
    root.render(
      useUI
        .getState()
        .sheets.at(-1)
        .render(() => {}),
    ),
  )
const type = (el, value) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
const field = () => host.querySelector('input[aria-describedby]')
const click = (text) =>
  act(() => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text).click())

const link = () => host.querySelector('.exalias-link')
const openNames = () => act(() => link().click())

it('stays one quiet line until asked: no field on the detail sheet, "Add another name" opens it (#624)', () => {
  exerciseDetailSheet(CATALOGUE.find((e) => e.id === '1162'))
  void render()
  expect(field()).toBeNull()
  expect(link().textContent.trim()).toBe('Add another name')
  void openNames()
  expect(host.querySelector('label[for="' + field().id + '"]').textContent).toBe('Other names')
  expect(document.activeElement).toBe(field())
})
it('saves, reopens and clears built-in aliases without creating a custom exercise or touching history', () => {
  const ex = CATALOGUE.find((e) => e.id === '1162')
  const before = structuredClone(useStore.getState().S)
  exerciseDetailSheet(ex)
  void render()
  void openNames()
  type(field(), ' OHP, Military press, ohp ')
  void click('Save names')
  expect(useStore.getState().S.exAliases[ex.id]).toEqual(['OHP', 'Military press'])
  expect(useStore.getState().S.customEx).toEqual([])
  expect(useStore.getState().S.workouts).toEqual(before.workouts)
  // Saved, it folds back into one line that says what it is called.
  expect(field()).toBeNull()
  expect(link().textContent.trim()).toBe('Also called OHP, Military press')
  exerciseDetailSheet(ex)
  void render()
  void openNames()
  expect(field().value).toBe('OHP, Military press')
  type(field(), '')
  void click('Save names')
  expect(useStore.getState().S.exAliases[ex.id]).toEqual([])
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
  }
  useStore.setState((s) => ({ S: { ...s.S, customEx: [ex] } }))
  registerCustom([ex])
  customExSheet(ex)
  void render()
  expect(field()).toBeNull()
  expect(link().textContent.trim()).toBe('Also called Old name')
  void openNames()
  expect(field().value).toBe('Old name')
  type(field(), 'Viking lift')
  void click('Save')
  const saved = useStore.getState().S.customEx[0]
  expect(saved).toMatchObject({ id: ex.id, n: ex.n, url: ex.url, aliases: ['Viking lift'] })
  expect(searchExercises([saved], 'Viking lift')).toEqual([saved])
})
it('a custom exercise saved without opening the field keeps the names it had', () => {
  const ex = { id: 'c1', n: 'My press', bp: 'shoulders', eq: 'barbell', custom: true, aliases: ['Old name'] }
  useStore.setState((s) => ({ S: { ...s.S, customEx: [ex] } }))
  registerCustom([ex])
  customExSheet(ex)
  void render()
  void click('Save')
  expect(useStore.getState().S.customEx[0].aliases).toEqual(['Old name'])
})
it('leaves unsaved edits out of state', () => {
  exerciseDetailSheet(CATALOGUE.find((e) => e.id === '1162'))
  void render()
  void openNames()
  type(field(), 'Unsaved name')
  expect(useStore.getState().S.exAliases).toEqual({})
})
it('picks which name the exercise is shown by, and back to its own (#903)', () => {
  const ex = CATALOGUE.find((e) => e.id === '1162')
  exerciseDetailSheet(ex)
  void render()
  expect(host.querySelector('[aria-label="Shown as"]')).toBeNull() // nothing to pick from yet
  void openNames()
  type(field(), 'OHP, Military press')
  void click('Save names')
  const chips = () => [...host.querySelectorAll('[aria-label="Shown as"] button')]
  expect(chips().map((b) => b.textContent)).toEqual([ex.n, 'OHP', 'Military press'])
  expect(chips()[0].getAttribute('aria-pressed')).toBe('true')
  void click('OHP')
  expect(useStore.getState().S.exShownName[ex.id]).toBe('OHP')
  expect(chips()[1].getAttribute('aria-pressed')).toBe('true')
  void click(ex.n)
  expect(useStore.getState().S.exShownName[ex.id]).toBeNull()
})
