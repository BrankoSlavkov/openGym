import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// The × in the exercise search (Library and the exercise picker), beside the live result
// count (search-count.test.tsx). It shows while there is text, one tap empties the search, and it
// clears only the text: a body-part filter that also narrows the list keeps its count.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { TestRouter } from './router/testing.tsx'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exercisePicker } from './sheets.tsx'
import Library from './views/Library.tsx'
import { EXDB } from './lib/exercises.ts'
import { $ } from './test-dom.test-util.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const mounted: Root[] = []
function mount(node: import('react').ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(node))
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
const clear = (host: HTMLElement) => host.querySelector<HTMLElement>('.search .clear')
const count = (host: HTMLElement) => host.querySelector<HTMLElement>('.search .search-count')

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  document.body.innerHTML = ''
})
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('exercise search clear button', () => {
  for (const [where, open] of [
    [
      'Library',
      () =>
        mount(
          <TestRouter>
            <Library />
          </TestRouter>,
        ),
    ],
    [
      'exercise picker',
      () => {
        exercisePicker(vi.fn())
        return renderTopSheet()
      },
    ],
  ] as const) {
    it(`${String(where as string | number | boolean | null | undefined)}: shows with text, and one tap empties the search`, () => {
      const host = open()
      const input = host.querySelector<HTMLInputElement>('.search input')
      expect(clear(host)).toBeNull()
      act(() => type(requiredTestValue(input), 'bench press'))
      expect(requiredTestValue(clear(host)).getAttribute('aria-label')).toBe('Clear')
      expect($(host, '.search').classList.contains('has-clear')).toBe(true)
      void act(() => requiredTestValue(clear(host)).click())
      expect(requiredTestValue(input).value).toBe('')
      expect(clear(host)).toBeNull()
      expect(count(host)).toBeNull()
      expect($(host, '.search').classList.contains('has-clear')).toBe(false)
    })

    it(`${String(where as string | number | boolean | null | undefined)}: clears only the text; a body-part filter keeps its count`, () => {
      const host = open()
      void act(() => requiredTestValue(chip(host, 'neck')).click())
      act(() => type(requiredTestValue(host.querySelector<HTMLInputElement>('.search input')), 'stretch'))
      void act(() => requiredTestValue(clear(host)).click())
      expect($<HTMLInputElement>(host, '.search input').value).toBe('')
      expect(Number(requiredTestValue(count(host)).textContent)).toBe(EXDB.filter((e) => e.bp === 'neck').length)
    })
  }
})
