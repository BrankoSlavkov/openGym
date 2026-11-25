import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #817: the print step, "With pictures" on by default and remembered on this device.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const env = vi.hoisted(() => ({ resolve: null as null | (() => void) }))
vi.mock('../lib/plan-share.ts', () => ({
  printPlan: vi.fn(
    (S, owner, opts) =>
      new Promise<void>((res) => {
        env.resolve = () => {
          opts.beforePrint?.()
          res()
        }
      }),
  ),
}))

import PrintPlanSheet from './PrintPlanSheet.tsx'
import { printPlan } from '../lib/plan-share.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { PRINT_PICTURES_KEY } from '../lib/print-pictures.ts'
import { interact, interactAsync, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

let root: TestRoot, host: HTMLElementTagNameMap['div'], close: import('vite-plus/test').Mock<() => void>

function mount(props = {}) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  close = vi.fn()
  void interact(() => root.render(<PrintPlanSheet {...props} close={close} />))
}
const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === label)
const toggle = () => host.querySelector<HTMLElement>('[role="switch"]')

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: { id: 'u1', name: 'Ana' } })
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

describe('PrintPlanSheet', () => {
  it('prints with pictures by default, says it is loading, then closes', async () => {
    mount({ routineId: 'r1', name: 'Push day' })
    expect(requiredTestValue(toggle()).getAttribute('aria-checked')).toBe('true')
    await interactAsync(async () => requiredTestValue(button('Print / Save as PDF')).click())
    expect(printPlan).toHaveBeenCalledOnce()
    const [, owner, opts] = vi.mocked(printPlan).mock.calls[0]
    expect(owner).toBe('Ana')
    expect(opts).toMatchObject({ routineId: 'r1', name: 'Push day', withPictures: true })
    expect(requiredTestValue(button('Loading…')).disabled).toBe(true)
    expect(close).not.toHaveBeenCalled()
    await interactAsync(async () => requiredTestValue(env.resolve)())
    expect(close).toHaveBeenCalledOnce()
  })

  it('remembers "off" on this device and prints the plain list then', async () => {
    mount()
    void interact(() => requiredTestValue(toggle()).click())
    expect(localStorage.getItem(PRINT_PICTURES_KEY)).toBe('0')
    await interactAsync(async () => requiredTestValue(button('Print / Save as PDF')).click())
    expect(vi.mocked(printPlan).mock.calls[0][2]).toMatchObject({ withPictures: false })
    expect(requiredTestValue(vi.mocked(printPlan).mock.calls[0][2]).routineId).toBeUndefined()
    await interactAsync(async () => requiredTestValue(env.resolve)())
    void interact(() => root.unmount())
    host.remove()
    mount()
    expect(requiredTestValue(toggle()).getAttribute('aria-checked')).toBe('false')
  })
})
