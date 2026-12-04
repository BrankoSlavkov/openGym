import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// #110: an exercise's settings sheet in the routine editor offers Replace, and the picker it opens
// says what the pick is for.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exConfigSheet, exercisePicker } from '../../sheets.tsx'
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
const button = (host: HTMLDivElement, label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === label)

beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('Replace exercise', () => {
  it('sits on the settings sheet of a routine exercise and closes it before handing over', () => {
    const onReplace = vi.fn()
    exConfigSheet(
      EXIDX['0025'],
      { sets: 3, mode: 'reps', reps: 10, weight: 60 },
      vi.fn(),
      vi.fn(),
      null,
      null,
      onReplace,
    )
    const host = renderTop()
    const replace = button(host, 'Replace exercise')
    expect(replace).toBeTruthy()
    void interact(() => requiredTestValue(replace).click())
    expect(onReplace).toHaveBeenCalledOnce()
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('names its save button after what saving does, when the caller says', () => {
    exConfigSheet(
      EXIDX['0289'],
      { sets: 3, mode: 'reps', reps: 10, weight: 30 },
      vi.fn(),
      null,
      null,
      null,
      null,
      'Replace',
    )
    const host = renderTop()
    expect(button(host, 'Replace')).toBeTruthy()
    expect(button(host, 'Save')).toBeUndefined()
    exConfigSheet(EXIDX['0289'], { sets: 3, mode: 'reps', reps: 10, weight: 30 }, vi.fn(), null, null)
    expect(button(renderTop(), 'Save')).toBeTruthy()
  })

  it('is not offered where there is no slot to replace', () => {
    exConfigSheet(EXIDX['0025'], null, vi.fn(), null, null)
    expect(button(renderTop(), 'Replace exercise')).toBeUndefined()
  })

  it('titles the picker for what the pick is for', () => {
    exercisePicker(vi.fn(), { title: 'Replace exercise' })
    expect(requiredTestValue(renderTop().querySelector('h3')).textContent).toBe('Replace exercise')
    exercisePicker(vi.fn())
    expect(requiredTestValue(renderTop().querySelector('h3')).textContent).toBe('Add exercise')
  })

  it('renders the swap icon when replacing and the plus icon when adding (#561)', () => {
    exercisePicker(vi.fn(), { title: 'Replace exercise', like: '0025' })
    const hostReplace = renderTop()
    const replaceIcon = hostReplace.querySelector<HTMLElement>('.list .item .iconbtn.chev svg')
    expect(replaceIcon?.getAttribute('data-icon')).toBe('swap')

    exercisePicker(vi.fn())
    const hostAdd = renderTop()
    const addIcon = hostAdd.querySelector<HTMLElement>('.list .item .iconbtn.chev svg')
    expect(addIcon?.getAttribute('data-icon')).toBe('plus')
  })
})
