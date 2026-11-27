/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A routine's folder (Q11): the editor's row says which, and its sheet takes a typed name, a
// chip for a folder already in use (Archive always there), or No folder.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'
import { RoutineFolderRow } from './RoutineFolder.solid.tsx'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn(), appBase: () => '/' }))

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const mounted: TestRoot[] = []
let host: HTMLDivElement

function draw(folder?: string) {
  const S = clone(DEF)
  S.routines = [
    { id: 'r1', name: 'Push', emoji: 'dumbbell', ex: [], ...(folder ? { folder } : {}) },
    { id: 'r2', name: 'Pull', emoji: 'dumbbell', ex: [], folder: 'Block 2' },
  ]
  useStore.setState({ S, user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  const routine = () => useStore.getState().S.routines[0]
  interact(() => root.render(() => <RoutineFolderRow r={routine()} />))
}
const folder = () => useStore.getState().S.routines[0].folder
const openSheet = () => {
  interact(() => host.querySelector<HTMLButtonElement>('button.lrow')!.click())
  return mountTopSheet(mounted)
}
const tap = (el: HTMLElement | undefined) => interact(() => el!.click())

beforeEach(() => useUI.setState({ sheets: [] }))
afterEach(() => {
  unmountAll(mounted)
  document.body.innerHTML = ''
})

describe('the routine folder row and sheet', () => {
  it('says None without a folder, and saves a typed one', () => {
    draw()
    expect(host.querySelector('.lrow-t')!.textContent).toBe('Folder')
    expect(host.querySelector('.lrow-v')!.textContent).toBe('None')
    const sheet = openSheet()
    const input = sheet.querySelector<HTMLInputElement>('input[aria-label="Folder name"]')
    expect(buttonIn(sheet, 'Save')!.disabled).toBe(true)
    expect(buttonIn(sheet, 'No folder')).toBeUndefined()
    interact(() => typeInto(input, '  Block 3 '))
    expect(buttonIn(sheet, 'Save')!.disabled).toBe(false)
    tap(buttonIn(sheet, 'Save'))
    expect(folder()).toBe('Block 3')
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('offers the folders in use and Archive as chips, the current one marked', () => {
    draw('Block 2')
    expect(host.querySelector('.lrow-v')!.textContent).toBe('Block 2')
    const sheet = openSheet()
    const chips = [...sheet.querySelectorAll<HTMLButtonElement>('.folder-chips .chip')]
    expect(chips.map((c) => c.textContent)).toEqual(['Block 2', 'Archive'])
    expect(chips[0].classList.contains('on')).toBe(true)
    tap(chips[1])
    expect(folder()).toBe('Archive')
  })

  it('Enter saves, and No folder takes it away', () => {
    draw('Block 2')
    let sheet = openSheet()
    const input = sheet.querySelector<HTMLInputElement>('input')!
    interact(() => typeInto(input, 'Strength'))
    interact(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(folder()).toBe('Strength')
    sheet = openSheet()
    tap(buttonIn(sheet, 'No folder'))
    expect(folder()).toBeUndefined()
  })
})
