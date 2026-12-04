/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { buttonIn } from './sheets/top-sheet.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import CommunityBits from './CommunityBits.solid.tsx'

const mock = vi.hoisted(() => {
  const tip = {
    id: 's_tip',
    by: { name: 'Anna' },
    at: new Date(2026, 10, 3, 12).getTime(),
    payload: { exId: '0025', text: 'Keep your wrists straight.' },
  }
  return {
    api: vi.fn(async (url: string) => {
      if (url.endsWith('/import'))
        return { type: 'tip', payload: tip.payload, origin: { kind: 'library', id: tip.id, by: 'Anna', at: tip.at } }
      return { items: [tip, { ...tip, id: 's_mine', mine: true, payload: { text: 'My own tip' } }] }
    }),
  }
})
vi.mock('../lib/api-client.ts', () => ({ apiClient: mock.api }))

let root: TestRoot
let host: HTMLDivElement
const settle = () => interactAsync(() => new Promise((resolve) => setTimeout(resolve, 0)))
const mount = async () => {
  interact(() => root.render(() => <CommunityBits ex={{ id: '0025' }} />))
  await settle()
}

beforeEach(() => {
  useStore.setState({
    S: { ...structuredClone(DEF), modules: { community: true }, exNotes: { '0025': 'My cue.' } },
    user: { id: 'ben' },
    config: { shared: { types: ['tip'] } },
  })
  useUI.setState({ sheets: [], toastMsg: '' })
  mock.api.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

it('lists tips by other people in the exercise sheet and appends one to the existing note', async () => {
  await mount()
  await vi.waitFor(() => {
    expect(mock.api).toHaveBeenCalledWith(expect.stringMatching(/type=tip.*ex=0025.*sort=popular/), expect.anything())
    expect(host.textContent).toContain('Keep your wrists straight.')
  })
  expect(host.textContent).toMatch(/by Anna · 3 Nov/)
  expect(host.textContent).not.toContain('My own tip')
  interact(() => requiredTestValue(buttonIn(host, 'Add to my note')).click())
  await vi.waitFor(() => {
    expect(useStore.getState().S.exNotes?.['0025']).toBe('My cue.\nKeep your wrists straight.')
  })
  expect(useUI.getState().toastMsg).toBe('Got it. It is in your note for this exercise.')
})

it('does not fetch tips with the module off or on a server without the library', async () => {
  useStore.getState().update((s) => {
    s.modules = { community: false }
  }, false)
  await mount()
  expect(host.textContent).not.toContain('Tips from your gym')
  expect(mock.api).not.toHaveBeenCalled()

  interact(() => {
    useStore.setState({ config: {} })
    useStore.getState().update((s) => {
      s.modules = { community: true }
    }, false)
  })
  await settle()
  expect(host.textContent).not.toContain('Tips from your gym')
  expect(mock.api).not.toHaveBeenCalled()
})
