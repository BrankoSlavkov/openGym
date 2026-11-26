/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A note on one set, through the real sheet stack: saved on the row, cleared by saving it empty or
// by Remove, and the sheet closes when its set goes away. (The save test was in
// lib/notes-render.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { SetRow } from '../../lib/domain-types.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { setNoteSheet } from './SetNoteSheet.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const withSets = (sets: SetRow[]) =>
  useStore.setState((s) => ({
    S: {
      ...s.S,
      active: { id: 'w1', d: '2026-08-25', start: 1, routineId: 'r1', name: 'Push', entries: [{ id: 'bench', sets }] },
    },
  }))
const firstSet = () => useStore.getState().S.active!.entries[0].sets![0]
const open = (title?: string) => {
  setNoteSheet(0, 0, title)
  return mountTopSheet(mounted)
}

beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
  withSets([{ w: 60, r: 5, done: false }])
})
afterEach(() => unmountAll(mounted))

describe('set note sheet', () => {
  it('saves and clears a note on one set', () => {
    let host = open()
    expect(host.querySelector('h3')!.textContent).toBe('Set note')
    expect(buttonIn(host, 'Remove note')).toBeUndefined()
    interact(() => typeInto(host.querySelector('textarea'), 'Paused at the bottom'))
    interact(() => buttonIn(host, 'Save')!.click())
    expect(firstSet().note).toBe('Paused at the bottom')
    expect(useUI.getState().sheets).toHaveLength(0)

    host = open()
    interact(() => typeInto(host.querySelector('textarea'), ''))
    interact(() => buttonIn(host, 'Save')!.click())
    expect(firstSet().note).toBeUndefined()
  })

  it('opens on the note there is, under the caller’s title, and Remove takes it away', () => {
    withSets([{ w: 60, r: 5, done: false, note: 'Felt easy' }])
    const host = open('Set 1')
    expect(host.querySelector('h3')!.textContent).toBe('Set 1')
    expect(host.querySelector('textarea')!.value).toBe('Felt easy')
    interact(() => buttonIn(host, 'Remove note')!.click())
    expect(firstSet().note).toBeUndefined()
  })

  it('closes when its set goes away', () => {
    open()
    expect(useUI.getState().sheets).toHaveLength(1)
    interact(() => withSets([]))
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})
