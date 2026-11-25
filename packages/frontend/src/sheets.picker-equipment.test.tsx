import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Issue #71: choosing a body part after picking an equipment type used to reset the equipment
// filter to "all equipment", even when the new muscle group still had exercises for it. The
// per-body-part chips no longer clear the equipment selection; the eqOn fallback only drops it
// for the current view when the new body part has nothing under that equipment.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exercisePicker } from './sheets.tsx'

const mounted: Root[] = []

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}

// The two chip strips render in order: body parts first, then equipment. Grab a chip by its
// visible label out of the whole picker.
const chipByText = (host: HTMLDivElement, text: string) => [...host.querySelectorAll<HTMLElement>('.chips .chip')].find((b) => b.textContent.trim() === text)
const isOn = (el: { className: string }) => el.className.split(/\s+/).includes('on')

beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  document.body.innerHTML = ''
})

afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('exercise picker equipment filter', () => {
  // The exact reproduction from issue #71: "lower arms" + "dumbbell", then switch to "upper arms".
  // Both body parts have dumbbell exercises, so the filter must stay selected across the switch.
  it('keeps the dumbbell filter when switching from lower arms to upper arms', () => {
    exercisePicker(vi.fn())
    const host = renderTop()

    // lower arms → dumbbell
    void act(() => requiredTestValue(chipByText(host, 'lower arms')).click())
    const eqChip = chipByText(host, 'dumbbell')
    expect(eqChip, 'dumbbell chip should be offered under lower arms').toBeTruthy()
    void act(() => requiredTestValue(eqChip).click())
    expect(isOn(requiredTestValue(chipByText(host, 'dumbbell')))).toBe(true)

    // switch to upper arms — dumbbell is still valid there, so it must remain selected
    void act(() => requiredTestValue(chipByText(host, 'upper arms')).click())
    expect(isOn(requiredTestValue(chipByText(host, 'upper arms')))).toBe(true)
    const eqAfter = chipByText(host, 'dumbbell')
    expect(eqAfter, 'dumbbell chip should still be present under upper arms').toBeTruthy()
    expect(isOn(requiredTestValue(eqAfter))).toBe(true)
    expect(isOn(requiredTestValue(chipByText(host, 'Any equipment')))).toBe(false)
  })
})
