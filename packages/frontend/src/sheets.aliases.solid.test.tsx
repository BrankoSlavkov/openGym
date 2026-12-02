/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from './test-required.ts'
import { beforeAll, afterEach, beforeEach, expect, it } from 'vite-plus/test'
import { customExSheet, loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { bindUI } from './components/ui.tsx'
import { registerCustom, searchExercises } from './lib/exercises.ts'
import { registerExerciseAliases } from './lib/exercise-aliases.ts'
import { mountTopSheet, typeInto, unmountAll } from './components/sheets/top-sheet.test-util.ts'
import { interact, type TestRoot } from './test-mount.ts'

beforeAll(() => loadSolidSheets())

bindUI(useUI)
const mounted: TestRoot[] = []
let host: HTMLDivElement
beforeEach(() => {
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  useUI.setState({ sheets: [], toastMsg: '' })
  registerCustom([])
  registerExerciseAliases({}, {})
})
afterEach(() => {
  unmountAll(mounted)
  host.remove()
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
  render()
  expect(field()).toBeNull()
  expect(requiredTestValue(link()).textContent.trim()).toBe('Also called Old name')
  openNames()
  expect(requiredTestValue(field()).value).toBe('Old name')
  type(requiredTestValue(field()), 'Viking lift')
  click('Save')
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
  render()
  click('Save')
  expect(useStore.getState().S.customEx[0].aliases).toEqual(['Old name'])
})
