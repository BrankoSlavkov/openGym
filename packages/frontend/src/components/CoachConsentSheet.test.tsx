import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The sheet itself: it names the provider, says what goes there and which way, and every way of
// leaving it settles the question. A sheet swiped away must count as "not now"; a promise that
// never settles is a Coach button that spins forever.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => ({ toast: vi.fn(), S: null as import('../lib/domain-types.ts').AppState | null, update: null as null | ((fn: (state: import('../lib/domain-types.ts').AppState) => void) => void) }))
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
const { askAiConsent, AiConsentSection } = await import('./CoachConsentSheet.tsx')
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
  mocks.update = vi.fn((fn: (state: import('../lib/domain-types.ts').AppState) => void) => fn(requiredTestValue(mocks.S)))
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() => root.render(<Sheets />))
})
afterEach(() => {
  void interact(() => root.unmount())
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

describe('asking', () => {
  it("names the provider, the data and the route through the user's server", async () => {
    let p!: ReturnType<typeof askAiConsent>
    await interactAsync(async () => {
      p = askAiConsent(requiredTestValue(server))
    })
    const text = host.textContent
    expect(text).toContain('Send your training to Google Gemini?')
    expect(text).toContain('through your openGym server to Google Gemini')
    expect(text).toContain('your server’s admin picked')
    for (const line of [
      'Your plan',
      'Your workouts',
      'Your body weight',
      'Your answers to the Coach',
      'Your unit and language',
      'Anything you type to the Coach',
    ])
      expect(text).toContain(line)
    expect(text).not.toMatch(/—/)
    await click(requiredTestValue(button('Allow')))
    await expect(p).resolves.toBe(true)
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('says it goes straight from this device for the phone\'s own key, and "Not now" answers false', async () => {
    let p!: ReturnType<typeof askAiConsent>
    await interactAsync(async () => {
      p = askAiConsent(requiredTestValue(device))
    })
    expect(host.textContent).toContain('this device sends this straight to openrouter.ai')
    await click(requiredTestValue(button('Not now')))
    await expect(p).resolves.toBe(false)
  })

  it('a sheet closed any other way (swiped down, the backdrop) is a "not now", not a hang', async () => {
    let p!: ReturnType<typeof askAiConsent>
    await interactAsync(async () => {
      p = askAiConsent(requiredTestValue(server))
    })
    await interactAsync(async () => {
      useUI.getState().closeSheet(useUI.getState().sheets[0].id)
    })
    await expect(p).resolves.toBe(false)
  })
})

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
