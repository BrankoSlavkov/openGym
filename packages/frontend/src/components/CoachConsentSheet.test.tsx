import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The React list that takes the data-sharing yes back (the Coach menu, until D6). The question
// itself is Solid now: CoachConsentSheet.solid.test.tsx.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  S: null as import('../lib/domain-types.ts').AppState | null,
  update: null as null | ((fn: (state: import('../lib/domain-types.ts').AppState) => void) => void),
}))
vi.mock('../store/useUI.ts', async () => {
  const { create } = await import('../store/create-store.ts')
  let n = 0
  interface ConsentUI {
    sheets: { id: string; render: (close: () => void) => React.ReactNode }[]
    toast: (...args: Parameters<typeof mocks.toast>) => void
    openSheet: (render: (close: () => void) => React.ReactNode) => { id: string; close: () => void }
    closeSheet: (id: string) => void
  }
  const useUI = create<ConsentUI>((set, get) => ({
    sheets: [],
    toast: (...a: Parameters<NonNullable<typeof mocks.toast>>) => mocks.toast(...a),
    openSheet(this: void, render) {
      const id = 's' + ++n
      set((s) => ({ sheets: [...s.sheets, { id, render }] }))
      return { id, close: () => get().closeSheet(id) }
    },
    closeSheet(this: void, id) {
      set((s) => ({ sheets: s.sheets.filter((x) => x.id !== id) }))
    },
  }))
  return { useUI }
})
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({ S: mocks.S, update: mocks.update })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  return { useStore }
})

const { useUI } = await import('../store/useUI.ts')
const { AiConsentSection } = await import('./CoachConsentSheet.tsx')
const { consentTarget, allowAi, hasAiConsent, _resetAiConsent } = await import('../lib/coach-consent.ts')

function Sheets() {
  const sheets = useUI((s) => s.sheets)
  return (
    <>
      {sheets.map((s) => (
        <div key={s.id} className="sheet">
          {s.render(() => useUI.getState().closeSheet(s.id))}
        </div>
      ))}
    </>
  )
}

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  localStorage.clear()
  _resetAiConsent()
  mocks.toast.mockReset()
  mocks.S = { coach: { cadence: { everyWorkouts: 4 } } }
  mocks.update = vi.fn((fn: (state: import('../lib/domain-types.ts').AppState) => void) =>
    fn(requiredTestValue(mocks.S)),
  )
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(<Sheets />))
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const click = async (el: { dispatchEvent: (arg0: MouseEvent) => void }) => {
  await interactAsync(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}
const server = consentTarget({ provider: 'gemini', host: 'generativelanguage.googleapis.com' }, 'server')
const device = consentTarget({ provider: 'compatible', host: 'openrouter.ai' }, 'device')

describe('the AI data sharing list', () => {
  const mountList = async () => {
    await interactAsync(async () => {
      root.render(
        <>
          <Sheets />
          <AiConsentSection />
        </>,
      )
    })
  }

  it('says nothing is allowed yet, then shows what was', async () => {
    await mountList()
    expect(host.textContent).toContain('Nothing allowed yet')
    await interactAsync(async () => {
      await allowAi(requiredTestValue(device))
    })
    expect(host.textContent).toContain('openrouter.ai')
    expect(host.textContent).toContain('With your API key')
  })

  it('withdrawing forgets the answer; for the server it also stops the automatic reviews', async () => {
    await allowAi(requiredTestValue(server))
    await mountList()
    expect(host.textContent).toContain('Through your server')
    await click(requiredTestValue(button('Withdraw')))
    expect(await hasAiConsent(server)).toBe(false)
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).cadence).toBe('off')
    expect(mocks.toast).toHaveBeenCalledWith('Withdrawn. The Coach will ask before it sends anything again.')
    expect(host.textContent).toContain('Nothing allowed yet')
  })
})
