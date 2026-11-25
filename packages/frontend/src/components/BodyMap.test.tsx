import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import BodyMap, { BodyMapLegend } from './BodyMap.tsx'
import { $ } from '../test-dom.test-util.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

let container: HTMLElementTagNameMap['div']
let root: import('react-dom/client').Root

// BodyMap fetches its ~90 KB of geometry with a dynamic import on first render, and the
// waitFor below allows one second for it. That is ample once the module is in the ESM
// registry and not always ample when it is not: on a loaded CI runner the first map render
// in this file paid the cold import and timed out, while every later test passed on the
// component's warm CACHE. Import it here so the wait covers rendering, not module loading,
// and the file stops depending on how fast the machine is.
beforeAll(() => import('../lib/body-paths.ts'))

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  void act(() => root.unmount())
  container.remove()
})

async function renderMap(props = {}) {
  await act(async () => {
    root.render(<BodyMap load={{ chest: 2 }} {...props} />)
  })
  await vi.waitFor(() => expect(container.querySelectorAll<HTMLElement>('.bm-v')).toHaveLength(2))
  return container.querySelector<HTMLElement>('.bm-m[aria-label="Chest"]')
}

describe('BodyMap interaction semantics', () => {
  it('keeps noninteractive maps as images without focusable muscle controls', async () => {
    await renderMap()
    expect(container.querySelectorAll<HTMLElement>('svg[role="img"]')).toHaveLength(2)
    expect(container.querySelector<HTMLElement>('[role="button"]')).toBeNull()
  })

  it('exposes interactive muscles as translated pressed buttons inside groups', async () => {
    const path = await renderMap({ selected: 'chest', onMuscle: vi.fn() })
    expect(container.querySelectorAll<HTMLElement>('svg[role="group"]')).toHaveLength(2)
    expect(path).toBeTruthy()
    expect(requiredTestValue(path).tabIndex).toBe(0)
    expect(requiredTestValue(path).getAttribute('aria-pressed')).toBe('true')
  })

  it.each(['Enter', ' '])('activates a muscle once with %s', async (key) => {
    const onMuscle = vi.fn()
    const path = await renderMap({ onMuscle })
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })

    void act(() => requiredTestValue(path).dispatchEvent(event))

    expect(onMuscle).toHaveBeenCalledTimes(1)
    expect(onMuscle).toHaveBeenCalledWith('chest')
    expect(event.defaultPrevented).toBe(key === ' ')
  })

  // P4: a muscle is several shapes (and on both views); one of them is its button, every one
  // still takes the tap. Fourteen "Forearms" in a row was what a screen reader got before.
  it('has one button per muscle, however many shapes draw it', async () => {
    const onMuscle = vi.fn()
    await renderMap({ onMuscle })
    const buttons = [...container.querySelectorAll<HTMLElement>('[role="button"]')]
    const names = buttons.map((b) => b.getAttribute('aria-label'))
    expect(names.length).toBeGreaterThan(10)
    expect(new Set(names).size).toBe(names.length)
    const shapes = [...container.querySelectorAll<HTMLElement>('.bm-m')]
    expect(shapes.length).toBeGreaterThan(buttons.length)
    const extra = shapes.find((p) => !p.hasAttribute('role'))
    expect(requiredTestValue(extra).getAttribute('aria-hidden')).toBe('true')
    expect(requiredTestValue(extra).hasAttribute('tabindex')).toBe(false)
    void act(() => requiredTestValue(extra).dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(onMuscle).toHaveBeenCalledTimes(1)
  })

  it('labels the existing legend direction for assistive technology', () => {
    void act(() => root.render(<BodyMapLegend />))
    expect($(container, '.hm-legend').getAttribute('aria-label')).toBe('Less More')
  })
})
