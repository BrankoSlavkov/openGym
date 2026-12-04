/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #817: the print step, "With pictures" on by default and remembered on this device.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const env = vi.hoisted(() => ({ resolve: null as null | (() => void) }))
vi.mock('../lib/plan-share.ts', () => ({
  printPlan: vi.fn(
    (_S, _owner, opts) =>
      new Promise<void>((res) => {
        env.resolve = () => {
          opts.beforePrint?.()
          res()
        }
      }),
  ),
}))

import { printPlanSheet } from './PrintPlanSheet.solid.tsx'
import { printPlan } from '../lib/plan-share.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { PRINT_PICTURES_KEY } from '../lib/print-pictures.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot, host: HTMLElementTagNameMap['div'], close: import('vite-plus/test').Mock<() => void>

// Opens the sheet with its function and draws its Solid view with a close the test watches.
function mount(opts: { routineId?: string; name?: string } = {}) {
  printPlanSheet(opts)
  const view = requiredTestValue(useUI.getState().sheets.at(-1)?.view)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  close = vi.fn()
  interact(() => root.render(() => view(close)))
}
const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === label)
const toggle = () => host.querySelector<HTMLElement>('[role="switch"]')

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useUI.setState({ sheets: [] })
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: { id: 'u1', name: 'Ana' } })
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('PrintPlanSheet', () => {
  it('prints with pictures by default, says it is loading, then closes', async () => {
    mount({ routineId: 'r1', name: 'Push day' })
    expect(host.querySelector('h3')?.textContent).toBe('Push day')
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
    expect(host.querySelector('h3')?.textContent).toBe('Weekly Training Plan')
    interact(() => requiredTestValue(toggle()).click())
    expect(localStorage.getItem(PRINT_PICTURES_KEY)).toBe('0')
    await interactAsync(async () => requiredTestValue(button('Print / Save as PDF')).click())
    expect(vi.mocked(printPlan).mock.calls[0][2]).toMatchObject({ withPictures: false })
    expect(requiredTestValue(vi.mocked(printPlan).mock.calls[0][2]).routineId).toBeUndefined()
    await interactAsync(async () => requiredTestValue(env.resolve)())
    interact(() => root.unmount())
    host.remove()
    mount()
    expect(requiredTestValue(toggle()).getAttribute('aria-checked')).toBe('false')
  })

  it('prints nothing more once swiped away while the pictures load', async () => {
    mount()
    await interactAsync(async () => requiredTestValue(button('Print / Save as PDF')).click())
    interact(() => root.unmount())
    await interactAsync(async () => requiredTestValue(env.resolve)())
    expect(close).not.toHaveBeenCalled()
    host.remove()
    mount()
  })
})
