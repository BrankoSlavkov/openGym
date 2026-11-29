/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Whose data a trainer is looking at. Each member's page must only ever show that member: a reply
// that comes late, after the trainer opened someone else, must never be drawn under their name.
// Trainer/Detail.solid.tsx loads once and drops replies after it closes, so this rests on a new
// Detail per member (`keyed` in trainer/Dashboard.solid.tsx), in the phone and the wide layout.
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createMemoryLocationStore, setAppLocationStore } from '../router/location-store.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { trainerAnswers } from './trainer/trainer.test-util.ts'
import TrainerPage from './Trainer.solid.tsx'

const server = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  // Each member read waits here until the test answers it, in whatever order it likes.
  waiting: new Map<string, (answer: unknown) => void>(),
}))
vi.mock('../lib/api.ts', () => ({
  api: (path: string) => {
    const [route = '', search] = path.split('?')
    if (route === '/api/trainer/member')
      return new Promise((resolve) => server.waiting.set(new URLSearchParams(search).get('id') ?? '', resolve))
    return Promise.resolve(server.answers[route] ?? {})
  },
  apiBlob: () => Promise.reject(new Error('no photos here')),
}))
vi.mock('../lib/nav.ts', () => ({ nav: vi.fn() }))

const settle = () => interact(() => new Promise((r) => setTimeout(r, 0)))
const reply = async (id: string, name: string) => {
  const member = server.answers['/api/trainer/member'] as Record<string, unknown>
  server.waiting.get(id)?.({ ...member, member: { id, name } })
  await settle()
  await settle()
}

let host: HTMLDivElement, root: TestRoot
let session = 0
beforeEach(() => {
  server.answers = trainerAnswers()
  server.waiting.clear()
  setAppLocationStore(createMemoryLocationStore(['/trainer']))
  useStore.setState({
    config: { trainers: { on: true, leadAccess: 'invite', roles: { trainer: true, lead: false } } } as never,
    user: { id: `u_switch_${++session}`, name: 'Marco' },
    S: structuredClone(DEF),
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
})

for (const [layout, wide] of [
  ['phone', false],
  ['wide', true],
] as const)
  describe(`opening one member, then another (${layout} layout)`, () => {
    const open = async (first: string) => {
      vi.spyOn(window, 'matchMedia').mockReturnValue({
        matches: wide,
        addEventListener: () => {},
        removeEventListener: () => {},
      } as unknown as MediaQueryList)
      const [id, setId] = createSignal(first)
      interact(() => root.render(() => <TrainerPage pathname={'/trainer/m/' + id()} params={{ id: id() }} />))
      await settle()
      expect(host.querySelector('.tr-dash')!.classList.contains('wide')).toBe(wide)
      return async (next: string) => {
        interact(() => void setId(next))
        await settle()
      }
    }
    const detail = () => host.querySelector('.tr-detail')?.textContent ?? ''

    it('never draws the first one’s late reply', async () => {
      const go = await open('u_anna')
      expect(server.waiting.has('u_anna')).toBe(true)
      await go('u_ben')
      expect(server.waiting.has('u_ben')).toBe(true)
      await reply('u_ben', 'Ben Second')
      expect(detail()).toContain('Ben Second')
      await reply('u_anna', 'Anna First')
      expect(detail()).toContain('Ben Second')
      expect(host.textContent).not.toContain('Anna First')
    })

    it('clears the first one at once, before the second one’s reply', async () => {
      const go = await open('u_anna')
      await reply('u_anna', 'Anna First')
      expect(detail()).toContain('Anna First')
      await go('u_ben')
      expect(host.textContent).not.toContain('Anna First')
      await reply('u_ben', 'Ben Second')
      expect(detail()).toContain('Ben Second')
    })
  })
