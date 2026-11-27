// @vitest-environment happy-dom
// createRoutineLinks: the link the app opened with and later ones typed into the address bar open
// what they ask for once the app is set up; a friend's routine leaves the address on the plan.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, createSignal, flush } from 'solid-js'
import { _setBootLinkForTests, incomingLink, type Incoming } from '../lib/routine-links.ts'
import { createRoutineLinks } from './create-routine-links.ts'

const hashTo = async (hash: string) => {
  window.location.hash = hash
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  await new Promise<void>((r) => setTimeout(r, 5))
}
const mount = (ready: () => boolean, open: (item: Incoming) => unknown) =>
  createRoot((d) => {
    createRoutineLinks(ready, open)
    return d
  })

beforeEach(async () => {
  _setBootLinkForTests(null)
  await hashTo('#/home')
})
afterEach(() => {
  _setBootLinkForTests(null)
})

describe('createRoutineLinks', () => {
  it('opens the link the app was opened with once the app is set up, and only once', async () => {
    _setBootLinkForTests({ payload: '1.j.e30' })
    const open = vi.fn()
    const [ready, setReady] = createSignal(false)
    const dispose = mount(ready, open)
    flush()
    await new Promise<void>((r) => setTimeout(r, 5))
    expect(open).not.toHaveBeenCalled()
    setReady(true)
    flush()
    await new Promise<void>((r) => setTimeout(r, 5))
    expect(open).toHaveBeenCalledWith({ payload: '1.j.e30' })
    dispose()
    const again = vi.fn()
    const dispose2 = mount(() => true, again)
    flush()
    await new Promise<void>((r) => setTimeout(r, 5))
    expect(again).not.toHaveBeenCalled()
    dispose2()
  })

  it('a #/r/ link typed later opens at once and puts the address on the plan', async () => {
    const open = vi.fn()
    const dispose = mount(() => true, open)
    flush()
    await hashTo('#/r/1.j.e30')
    expect(open).toHaveBeenCalledWith(incomingLink(location.origin + '/#/r/1.j.e30'))
    expect(window.location.hash).toBe('#/plan')
    dispose()
  })

  it('one that arrives before the app is set up waits for it', async () => {
    const open = vi.fn()
    const [ready, setReady] = createSignal(false)
    const dispose = mount(ready, open)
    flush()
    await hashTo('#/r/1.j.e30')
    expect(open).not.toHaveBeenCalled()
    setReady(true)
    flush()
    await new Promise<void>((r) => setTimeout(r, 5))
    expect(open).toHaveBeenCalledTimes(1)
    expect(open.mock.calls[0][0]).toEqual({ payload: '1.j.e30' })
    dispose()
  })

  it('stops listening when its owner goes', async () => {
    const open = vi.fn()
    const dispose = mount(() => true, open)
    flush()
    dispose()
    await hashTo('#/r/1.j.e30')
    expect(open).not.toHaveBeenCalled()
  })
})
