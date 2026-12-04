/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// In the app itself: the chat opens at its end. A navigation also puts the page at the top, and the
// chat must land after that, also on a second visit, when its chunk is loaded and it is drawn in the
// same pass as the navigation (migration-plan.md, D6).
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import App from '../App.solid.tsx'
import { nav } from '../lib/nav.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { profile } from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api.ts')>()
  return {
    ...actual,
    beacon: vi.fn(),
    api: vi.fn(async (path: string) => {
      if (path === '/api/me') return { user: { id: 'u1', name: 'Ana' } }
      if (path === '/api/config') return { allow_guest: true, coach: { enabled: true } }
      return {}
    }),
  }
})
// The shell fetches Plan as it loads (solid-views.ts): see App.scroll-top.solid.test.tsx.
afterAll(async () => {
  await import('./Plan.solid.tsx')
}, 60_000)

let host: HTMLDivElement, root: TestRoot
let order: string[]
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  order = []
  window.scrollTo = vi.fn(() => void order.push('top'))
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => void order.push('end'))
})
afterEach(() => {
  void interactAsync(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  useUI.getState().stopRest?.()
})

const until = async (ok: () => unknown) => {
  for (let i = 0; i < 500 && !ok(); i++) await interactAsync(() => new Promise<void>((r) => setTimeout(r, 10)))
  expect(ok()).toBeTruthy()
}

it('opens at the end of the thread, on the first visit and on the next', async () => {
  localStorage.setItem('gym_owner', 'u1')
  localStorage.setItem('gym_state_v1', JSON.stringify(profile()))
  window.location.hash = '#/plan'
  useStore.setState({ S: profile() })
  await interactAsync(() => root.render(() => <App />))
  await until(() => useStore.getState().ready && useStore.getState().user && document.querySelector('#tabbar'))
  useStore.setState({ S: profile() })
  for (let visit = 0; visit < 2; visit++) {
    order = []
    await interactAsync(() => nav('/coach'))
    await until(() => document.querySelector('.page:not(.under) .composer') && order.includes('end'))
    expect(order.at(-1)).toBe('end')
    expect(order).toContain('top')
    await interactAsync(() => nav('/plan'))
    await until(() => !document.querySelector('.composer'))
  }
})
