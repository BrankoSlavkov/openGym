import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ S: {} as import('../lib/domain-types.ts').AppState }))
vi.mock('../store/useStore.ts', () => {
  const update = (fn: (state: import('../lib/domain-types.ts').AppState) => void) => {
    const next = JSON.parse(JSON.stringify(mocks.S))
    fn(next)
    mocks.S = next
  }
  const useStore = (sel?: (state: { S: typeof mocks.S; update: typeof update }) => unknown) => (sel ? sel({ S: mocks.S, update }) : { S: mocks.S, update })
  useStore.getState = () => ({ S: mocks.S, update })
  return { useStore }
})
import NewExDefaultsSheet, { newExLine } from './NewExDefaultsSheet.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  mocks.S = {}
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})
const btn = (label: string) =>
  [...host.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === label || b.textContent === label)

describe('New exercises start with', () => {
  it('steps the sets down and saves them; back to 3 × 10 saves nothing at all', async () => {
    const close = vi.fn()
    void interact(() => root.render(<NewExDefaultsSheet close={close} />))
    expect(newExLine(mocks.S)).toBe('3 × 10 · 3 × 0:45')
    const minus = [...host.querySelectorAll('button')].filter((b) =>
      /Decrease|−|-/.test(b.getAttribute('aria-label') || b.textContent),
    )
    await interactAsync(async () => {
      minus[0].click()
    })
    await interactAsync(async () => {
      requiredTestValue(btn('Save')).click()
    })
    expect(mocks.S.newExDefaults).toEqual({ sets: 2, reps: 10, sec: 45 })
    expect(newExLine(mocks.S)).toBe('2 × 10 · 2 × 0:45')
    expect(close).toHaveBeenCalled()
    void interact(() => root.render(<NewExDefaultsSheet close={close} key="2" />))
    await interactAsync(async () => {
      requiredTestValue(btn('Back to 3 × 10')).click()
    })
    await interactAsync(async () => {
      requiredTestValue(btn('Save')).click()
    })
    expect('newExDefaults' in mocks.S).toBe(false)
  })
})
