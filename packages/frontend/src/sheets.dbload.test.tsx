import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// What a dumbbell weight means (issue #474), where it is picked: the exercise's own default on its
// detail sheet (S.dbLoad, stamped), a routine slot's own choice on the exercise settings
// (cfg.dbLoad, written only when it differs from the exercise's default).
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { EXIDX } from './lib/exercises.ts'
import { useStore, DEF } from './store/useStore.ts'
import { useUI, type SheetEntry } from './store/useUI.ts'
import { exConfigSheet, exerciseDetailSheet } from './sheets.tsx'
import { withDbLoad } from './lib/dumbbells.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const BENCH = EXIDX['0289'] // dumbbell bench press
const SQUAT = EXIDX['0043'] // barbell
const mounted: [TestRoot, HTMLDivElement][] = []
function render(sheet: SheetEntry|undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const S = () => useStore.getState().S
const segButton = (host: HTMLDivElement, text: string) => [...host.querySelectorAll<HTMLElement>('.seg button')].find((b) => b.textContent.trim() === text)
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

describe('weight means', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach(([root, host]) => {
        root.unmount()
        host.remove()
      })
    })
  })

  it('the detail sheet sets the exercise default, stamped, and shows As entered until then', () => {
    exerciseDetailSheet(BENCH)
    const host = render(useUI.getState().sheets.at(-1))
    expect(host.textContent).toContain('Weight means')
    expect(requiredTestValue(segButton(host, 'As entered')).classList.contains('on')).toBe(true)
    expect(host.textContent).toContain('Counted as you type it, the way it always was.')
    void interact(() => requiredTestValue(segButton(host, 'Each')).click())
    expect(S().dbLoad[BENCH.id]).toEqual({ mode: 'each', _ts: expect.any(Number) })
    expect(host.textContent).toContain('Volume counts both.')
    void interact(() => requiredTestValue(segButton(host, 'As entered')).click())
    expect(S().dbLoad[BENCH.id]).toEqual({ mode: null, _ts: expect.any(Number) })
  })

  it('is not offered for a barbell', () => {
    exerciseDetailSheet(SQUAT)
    const host = render(useUI.getState().sheets.at(-1))
    expect(host.textContent).not.toContain('Weight means')
  })

  it('a routine slot saves its own pick and nothing when it follows the exercise', () => {
    const onSave = vi.fn()
    exConfigSheet(BENCH, { sets: 3, reps: 10, weight: 20, mode: 'reps' }, onSave)
    let host = render(useUI.getState().sheets.at(-1))
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('dbLoad')

    exConfigSheet(BENCH, { sets: 3, reps: 10, weight: 20, mode: 'reps' }, onSave)
    host = render(useUI.getState().sheets.at(-1))
    void interact(() => requiredTestValue(segButton(host, 'Both')).click())
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[1][0].dbLoad).toBe('total')
  })

  it('a slot whose exercise means per bell can still say as entered, and repeating the default drops the key', () => {
    useStore.setState((s) => ({ S: { ...s.S, dbLoad: withDbLoad({}, BENCH.id, 'each', 1) } }))
    const onSave = vi.fn()
    // A session target stamped with the exercise's own meaning is not the slot's choice.
    exConfigSheet(BENCH, { sets: 3, reps: 10, weight: 20, mode: 'reps', dbLoad: 'each' }, onSave)
    let host = render(useUI.getState().sheets.at(-1))
    expect(requiredTestValue(segButton(host, 'Each')).classList.contains('on')).toBe(true)
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('dbLoad')

    exConfigSheet(BENCH, { sets: 3, reps: 10, weight: 20, mode: 'reps' }, onSave)
    host = render(useUI.getState().sheets.at(-1))
    void interact(() => requiredTestValue(segButton(host, 'As entered')).click())
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[1][0].dbLoad).toBe('as')
  })
})
