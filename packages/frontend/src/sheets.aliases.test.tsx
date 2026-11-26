import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { beforeAll, afterEach, beforeEach, expect, it } from 'vite-plus/test'
import { loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { bindUI } from './components/ui.tsx'
import { customExSheet } from './sheets.tsx'
import { registerCustom, searchExercises } from './lib/exercises.ts'
import { registerExerciseAliases } from './lib/exercise-aliases.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

beforeAll(() => loadSolidSheets())

bindUI(useUI)
let root: TestRoot, host: HTMLElementTagNameMap['div']
beforeEach(() => {
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  useUI.setState({ sheets: [], toastMsg: '' })
  registerCustom([])
  registerExerciseAliases({}, {})
  host = document.createElement('div')
  document.body.append(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  registerCustom([])
  registerExerciseAliases({}, {})
})
const render = () => interact(() => root.render(requiredTestValue(useUI.getState().sheets.at(-1)).render(() => {})))
const type = (el: { dispatchEvent: (arg0: Event) => void }, value: string) =>
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')).set).call(
      el,
      value,
    )
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
const field = () => host.querySelector<HTMLInputElement>('input[aria-describedby]')
const click = (text: string) =>
  interact(() =>
    requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)).click(),
  )

const link = () => host.querySelector<HTMLElement>('.exalias-link')
const openNames = () => interact(() => requiredTestValue(link()).click())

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
  const ex = {
    id: 'c1',
    n: 'My press',
    bp: 'shoulders',
    eq: 'barbell',
    custom: true,
    aliases: ['Old name'],
  } satisfies Parameters<typeof customExSheet>[0]
  useStore.setState((s) => ({ S: { ...s.S, customEx: [ex] } }))
  registerCustom([ex])
  customExSheet(ex)
  void render()
  void click('Save')
  expect(useStore.getState().S.customEx[0].aliases).toEqual(['Old name'])
})
// The detail sheet's other names: components/sheets/ExerciseDetailSheet.aliases.solid.test.tsx.
