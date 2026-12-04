import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// Issue #521: the workout's "Add exercise" picker showed the Muscle and Equipment chip rows but not
// the Type row the Exercise browser has (strength, calisthenics, stretching...). Same row, same
// fallback: a type the muscle group narrows away is ignored for that view, not forgotten.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { EXDB } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exercisePicker } from '../../sheets.tsx'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import { sheetNode } from './top-sheet.test-util.ts'

beforeAll(() => loadSolidSheets())

const mounted: TestRoot[] = []

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}

const chipByText = (host: HTMLDivElement, text: string) => [...host.querySelectorAll<HTMLElement>('.chips .chip')].find((b) => b.textContent.trim() === text)
const isOn = (el: { className: string }) => el.className.split(/\s+/).includes('on')
// Every row's add button carries the exercise's name, so it tells which exercises are listed.
const listed = (host: HTMLDivElement) =>
  [...host.querySelectorAll<HTMLElement>('.list .item button[aria-label]')].map((b) => b.getAttribute('aria-label'))

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  document.body.innerHTML = ''
})

afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('exercise picker type filter', () => {
  it('shows the Type row between the muscle groups and the equipment, like the Library', () => {
    exercisePicker(vi.fn())
    const host = renderTop()
    const strips = [...host.querySelectorAll<HTMLElement>('.chips')]
    expect(strips).toHaveLength(3)
    expect(requiredTestValue(strips[1].querySelector<HTMLElement>('.chip')).textContent.trim()).toBe('Any type')
    expect(isOn(requiredTestValue(chipByText(host, 'Any type')))).toBe(true)
    expect(chipByText(host, 'stretching')).toBeTruthy()
    expect(requiredTestValue(strips[2].querySelector<HTMLElement>('.chip')).textContent.trim()).toBe('Any equipment')
  })

  it('narrows the list to the picked type', () => {
    exercisePicker(vi.fn())
    const host = renderTop()
    void interact(() => requiredTestValue(chipByText(host, 'stretching')).click())
    expect(isOn(requiredTestValue(chipByText(host, 'stretching')))).toBe(true)
    const names = listed(host)
    expect(names.length).toBeGreaterThan(0)
    const catOf = new Map(EXDB.map((e) => [`Add “${exerciseNameText(e)}”`, e.cat]))
    expect(names.filter((n) => catOf.get(requiredTestValue(n)) !== 'stretching')).toEqual([])
  })

  it('keeps the type across a muscle group that has none of it, and picks it back up', () => {
    exercisePicker(vi.fn())
    const host = renderTop()
    void interact(() => requiredTestValue(chipByText(host, 'yoga')).click())
    // Lower arms have no yoga: the row drops the choice for this view instead of listing nothing.
    void interact(() => requiredTestValue(chipByText(host, 'lower arms')).click())
    expect(chipByText(host, 'yoga')).toBeFalsy()
    expect(listed(host).length).toBeGreaterThan(0)
    void interact(() => requiredTestValue(chipByText(host, 'back')).click())
    expect(isOn(requiredTestValue(chipByText(host, 'yoga')))).toBe(true)
  })
})
