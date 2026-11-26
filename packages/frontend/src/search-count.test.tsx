import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// The live result count in the exercise search (idea: GitLab !31, sagnikpatra301): the Library
// and the exercise picker show how many exercises are left once a search or a filter narrows
// the list, and say it in words to a screen reader.
import React from 'react'
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exercisePicker } from './sheets.tsx'
import Library from './views/Library.solid.tsx'
import { createComponent } from 'solid-js'
import { registerExerciseAliases } from './lib/exercise-aliases.ts'
import { EXDB, searchExercises } from './lib/exercises.ts'
import { $ } from './test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

beforeAll(() => loadSolidSheets())

const mounted: TestRoot[] = []
function mount(node: import('./test-mount.ts').Renderable) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
const renderTopSheet = () => {
  const sheet = useUI.getState().sheets.at(-1)
  return mount(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id)))
}
function type(el: HTMLElement, value: string) {
  requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value')).set).call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
const chip = (host: HTMLElement, text: string) => [...host.querySelectorAll<HTMLElement>('.chips .chip')].find((b) => b.textContent.trim() === text)
// Every body part again: the picker's "All" chip, or in the Library (one filter row since 1.4.5,
// P7) a second tap on the chosen body part.
const allParts = (host: HTMLElement) => chip(host, 'All') || host.querySelector<HTMLElement>('.lib-filters .chip.on[aria-pressed="true"]')
const count = (host: HTMLElement) => host.querySelector<HTMLElement>('.search .search-count')

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  registerExerciseAliases({}, {})
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

// The screens run the same search over the same catalogue, so the expected numbers come from it.
const matches = (q: string|null|undefined) => searchExercises([...EXDB], q).length

describe('exercise search result count', () => {
  for (const [where, open] of [
    ['Library', () => mount(() => createComponent(Library, {}))],
    [
      'exercise picker',
      () => {
        exercisePicker(vi.fn())
        return renderTopSheet()
      },
    ],
  ] as const) {
    it(`${String(where as string | number | boolean | null | undefined)}: finds aliases, follows edits and clears, and keeps filters`, () => {
      const host = open()
      const input = host.querySelector<HTMLInputElement>('.search input')
      const update = (fn: (state: ProfileState) => void) => interact(() => useStore.getState().update(fn))
      update((s) => {
        s.exAliases = { '1162': ['Zentara lift'] }
        s.customEx = [
          {
            id: 'calias',
            n: 'Custom shoulder press',
            bp: 'shoulders',
            eq: 'barbell',
            custom: true,
            aliases: ['Harbour lift'],
          },
        ]
      })
      for (const query of ['Zentara lift', 'ZENTARA LIFT', 'zentara', 'lift zentara', 'zentara barbell']) {
        interact(() => type(requiredTestValue(input), query))
        expect(requiredTestValue(count(host)).textContent).toBe('1')
        expect(host.textContent.toLowerCase()).toContain('barbell standing military press')
      }
      interact(() => type(requiredTestValue(input), 'Harbour lift'))
      expect(requiredTestValue(count(host)).textContent).toBe('1')
      expect(host.textContent).toContain('Custom shoulder press')
      interact(() => type(requiredTestValue(input), 'Zentara lift'))
      void interact(() => requiredTestValue(chip(host, 'neck')).click())
      expect(requiredTestValue(count(host)).textContent).toBe('0')
      void interact(() => requiredTestValue(allParts(host)).click())
      expect(requiredTestValue(count(host)).textContent).toBe('1')
      update((s) => {
        s.exAliases['1162'] = ['Summit lift']
      })
      expect(requiredTestValue(count(host)).textContent).toBe('0')
      interact(() => type(requiredTestValue(input), 'Summit lift'))
      expect(requiredTestValue(count(host)).textContent).toBe('1')
      update((s) => {
        s.exAliases['1162'] = []
      })
      expect(requiredTestValue(count(host)).textContent).toBe('0')
      interact(() => type(requiredTestValue(input), 'barbell standing military press'))
      expect(Number(requiredTestValue(count(host)).textContent)).toBeGreaterThan(0)
    })

    it(`${String(where as string | number | boolean | null | undefined)}: appears with a search, follows it, and goes when the search is cleared`, () => {
      const host = open()
      const input = host.querySelector<HTMLInputElement>('.search input')
      expect(count(host)).toBeNull()
      expect($(host, '.search').classList.contains('has-count')).toBe(false)

      interact(() => type(requiredTestValue(input), 'bench press'))
      const n = matches('bench press')
      expect(n).toBeGreaterThan(1)
      expect(requiredTestValue(count(host)).textContent).toBe(String(n))
      expect(requiredTestValue(count(host)).getAttribute('aria-label')).toBe(`${n} exercises`)
      expect($(host, '.search').classList.contains('has-count')).toBe(true)

      interact(() => type(requiredTestValue(input), 'bench press dumbbell incline'))
      expect(Number(requiredTestValue(count(host)).textContent)).toBe(matches('bench press dumbbell incline'))

      interact(() => type(requiredTestValue(input), ''))
      expect(count(host)).toBeNull()
    })

    it(`${String(where as string | number | boolean | null | undefined)}: counts a body-part filter too, and reads "1 exercise" for one`, () => {
      const host = open()
      void interact(() => requiredTestValue(chip(host, 'neck')).click())
      const neck = EXDB.filter((e) => e.bp === 'neck').length
      expect(Number(requiredTestValue(count(host)).textContent)).toBe(neck)
      const one = EXDB.find((e) => searchExercises([...EXDB], e.n).length === 1)
      void interact(() => requiredTestValue(allParts(host)).click())
      interact(() => type(requiredTestValue(host.querySelector<HTMLInputElement>('.search input')), requiredTestValue(one).n))
      expect(requiredTestValue(count(host)).textContent).toBe('1')
      expect(requiredTestValue(count(host)).getAttribute('aria-label')).toBe('1 exercise')
    })
  }
})
