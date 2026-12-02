/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The data-sharing question and its list, in Solid (migration-plan.md, C6). The sheet names the
// provider, says what goes there and which way, and every way of leaving it settles the question:
// a sheet swiped away must count as "not now"; a promise that never settles is a Coach button that
// spins forever. The list shows what was allowed and takes it back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { useUI } from '../store/useUI.ts'
import { useStore } from '../store/useStore.ts'
import type { AppState } from '../lib/domain-types.ts'
import { consentTarget, allowAi, hasAiConsent, _resetAiConsent } from '../lib/coach-consent.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'
import { askAiConsent } from './CoachConsentSheet.solid.tsx'
import AiConsentSection from './AiConsentSection.solid.tsx'

const toast = vi.fn()
const mounted: TestRoot[] = []
let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  localStorage.clear()
  _resetAiConsent()
  toast.mockReset()
  useUI.setState({ sheets: [], toast } as never)
  useStore.setState({
    S: { coach: { cadence: { everyWorkouts: 4 } } } as AppState,
    user: null,
    pushState: async () => {},
  } as never)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  unmountAll(mounted)
  document.body.innerHTML = ''
})

const click = async (el: HTMLElement | undefined) => {
  await interactAsync(async () => requiredTestValue(el).click())
}
const server = requiredTestValue(
  consentTarget({ provider: 'gemini', host: 'generativelanguage.googleapis.com' }, 'server'),
)
const device = requiredTestValue(consentTarget({ provider: 'compatible', host: 'openrouter.ai' }, 'device'))

describe('asking (Solid)', () => {
  it("names the provider, the data and the route through the user's server", async () => {
    const p = askAiConsent(server)
    const sheet = mountTopSheet(mounted)
    const text = sheet.textContent
    expect(text).toContain('Send your training to Google Gemini?')
    expect(text).toContain('through your RepLedger server to Google Gemini')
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
    await click(buttonIn(sheet, 'Allow'))
    await expect(p).resolves.toBe(true)
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('says it goes straight from this device for the phone\'s own key, and "Not now" answers false', async () => {
    const p = askAiConsent(device)
    const sheet = mountTopSheet(mounted)
    expect(sheet.textContent).toContain('this device sends this straight to openrouter.ai')
    await click(buttonIn(sheet, 'Not now'))
    await expect(p).resolves.toBe(false)
  })

  it('a sheet closed any other way (swiped down, the backdrop) is a "not now", not a hang', async () => {
    const p = askAiConsent(server)
    await interactAsync(async () => useUI.getState().closeSheet(requiredTestValue(useUI.getState().sheets[0]).id))
    await expect(p).resolves.toBe(false)
  })
})

describe('the AI data sharing list (Solid)', () => {
  const mountList = async () => {
    interact(() => root.render(() => <AiConsentSection />))
    await interactAsync(() => new Promise((r) => setTimeout(r, 0)))
  }

  it('says nothing is allowed yet, then shows what was', async () => {
    await mountList()
    expect(host.textContent).toContain('Nothing allowed yet')
    await interactAsync(async () => {
      await allowAi(device)
    })
    await interactAsync(() => new Promise((r) => setTimeout(r, 0)))
    expect(host.textContent).toContain('openrouter.ai')
    expect(host.textContent).toContain('With your API key')
  })

  it('withdrawing forgets the answer; for the server it also stops the automatic reviews', async () => {
    await allowAi(server)
    await mountList()
    expect(host.textContent).toContain('Through your server')
    await click(buttonIn(host, 'Withdraw'))
    await interactAsync(() => new Promise((r) => setTimeout(r, 0)))
    expect(await hasAiConsent(server)).toBe(false)
    expect(requiredTestValue(useStore.getState().S.coach).cadence).toBe('off')
    expect(toast).toHaveBeenCalledWith('Withdrawn. The Coach will ask before it sends anything again.')
    expect(host.textContent).toContain('Nothing allowed yet')
  })
})
