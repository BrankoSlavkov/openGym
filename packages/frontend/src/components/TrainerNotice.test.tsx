/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import { setNav } from '../lib/nav.ts'
import { useStore } from '../store/useStore.ts'
import TrainerNotice from './TrainerNotice.solid.tsx'

const api = vi.hoisted(() => vi.fn<(path: string) => Promise<unknown>>())
vi.mock('../lib/api.ts', () => ({ api, remoteAuth: () => null }))

let host: HTMLDivElement
let root: TestRoot
const navigate = vi.fn()
const notice = () => host.querySelector<HTMLButtonElement>('.tr-notice')
const settle = () => interactAsync(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
const enable = (trainer: boolean) => {
  useStore.setState({ config: { trainers: { on: true, leadAccess: 'invite', roles: { trainer, lead: false } } } })
}

beforeEach(() => {
  api.mockReset()
  navigate.mockClear()
  setNav(navigate)
  useStore.setState({ user: { id: 'lea', name: 'Lea' }, config: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})

afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('the trainer notice on Home', () => {
  it('only reads the inbox when enabled, and opens settings for unseen open items', async () => {
    api.mockResolvedValue({
      items: [
        { kind: 'comment', status: 'open', from: { name: 'Marco' } },
        { kind: 'suggest', status: 'open', from: { name: 'Sara' } },
        { kind: 'comment', status: 'open', seen: true },
        { kind: 'offer', status: 'expired' },
      ],
    })
    interact(() => root.render(() => <TrainerNotice />))
    expect(api).not.toHaveBeenCalled()
    interact(() => enable(false))
    await settle()
    expect(api.mock.calls.map(([path]) => path)).toEqual(['/api/sharing/inbox'])
    expect(notice()?.textContent).toContain('Marco left you a note and 1 more')
    interact(() => requiredTestValue(notice()).click())
    expect(navigate).toHaveBeenCalledWith('/settings/trainer')
  })

  it('shows connection requests only for trainers, and drops a previous account’s notice', async () => {
    api.mockImplementation(async (path) => (path === '/api/trainer' ? { requests: [{}] } : { items: [] }))
    enable(true)
    interact(() => root.render(() => <TrainerNotice />))
    await settle()
    expect(notice()?.textContent).toContain('1 want to connect with you')
    interact(() => requiredTestValue(notice()).click())
    expect(navigate).toHaveBeenCalledWith('/trainer')
    interact(() => {
      useStore.setState({ user: { id: 'tim', name: 'Tim' } })
      enable(false)
    })
    await settle()
    expect(notice()).toBeNull()
  })
})
