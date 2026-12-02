/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Reminders (was Settings.push.test.tsx and Settings.nudge.test.tsx, React): what the push
// switch shows when it opens, the missed-workout nudge, and that a reply arriving after the account
// changed is neither drawn nor acted on.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'
import { mountTopSheet, unmountAll } from '../../components/sheets/top-sheet.test-util.ts'

vi.mock('../../lib/push.ts', () => ({
  pushSupported: () => true,
  enablePush: vi.fn(async () => {}),
  disablePush: vi.fn(async () => {}),
  sendTestPush: vi.fn(async () => {}),
  syncPushSubscription: vi.fn(async () => true),
}))

const { useStore } = await import('../../store/useStore.ts')
const { useUI } = await import('../../store/useUI.ts')
const push = await import('../../lib/push.ts')
const { default: NotificationsCard } = await import('./NotificationsCard.solid.tsx')

let host: HTMLDivElement, root: TestRoot, toast: ReturnType<typeof vi.fn<(msg: string) => void>>
const mounted: TestRoot[] = []
const originalWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker')
beforeEach(() => {
  toast = vi.fn<(msg: string) => void>()
  useUI.setState({ sheets: [], toast })
  useStore.setState({
    user: { id: 'u1', name: 'One' },
    S: { ...useStore.getInitialState().S, unit: 'kg', reminder: { on: true, time: '08:00', tz: 'Europe/Zurich' } },
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  unmountAll(mounted)
  interact(() => root.unmount())
  host.remove()
  if (originalWorker) Object.defineProperty(navigator, 'serviceWorker', originalWorker)
  else Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.mocked(push.syncPushSubscription)
    .mockReset()
    .mockImplementation(async () => true)
  vi.mocked(push.enablePush)
    .mockReset()
    .mockImplementation(async () => {})
  vi.mocked(push.disablePush)
    .mockReset()
    .mockImplementation(async () => {})
})

const settle = () =>
  interactAsync(async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve()
  })
const mount = async () => {
  interact(() => root.render(() => <NotificationsCard />))
  await settle()
}
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title)
const row = (text: string) => [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes(text))
const switchIn = (r: HTMLElement | undefined) =>
  requiredTestValue(requiredTestValue(r).querySelector<HTMLElement>('[role="switch"]'))
const pushState = () => switchIn(rowTitled('Push notifications')).getAttribute('aria-checked')
const browserHolds = (subscription: { endpoint: string }) =>
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { ready: Promise.resolve({ pushManager: { getSubscription: async () => subscription } }) },
  })
const deferred = <T,>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

// "On" is the server holding this browser's subscription; when the server cannot be asked, the
// browser's own side stands in. A server that refused the subscription has answered.
describe('Settings → Reminders: what the push switch shows when it opens', () => {
  it("on, when the server holds this browser's subscription", async () => {
    await mount()
    expect(pushState()).toBe('true')
    expect(toast).not.toHaveBeenCalled()
  })

  it("the browser's side, when the server cannot be asked", async () => {
    browserHolds({ endpoint: 'https://push.example/e1' })
    vi.mocked(push.syncPushSubscription).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await mount()
    expect(pushState()).toBe('true')
    expect(toast).not.toHaveBeenCalled()
  })

  it("off, with the server's reason, when the server refused this browser's subscription", async () => {
    browserHolds({ endpoint: 'https://push.example/e1' })
    vi.mocked(push.syncPushSubscription).mockRejectedValueOnce(
      Object.assign(new Error('this subscription belongs to another account'), { status: 409, refused: true }),
    )
    await mount()
    expect(pushState()).toBe('false')
    expect(toast).toHaveBeenCalledWith('this subscription belongs to another account')
  })

  it('asks for the browser’s permission only when the switch is turned on', async () => {
    vi.mocked(push.syncPushSubscription).mockResolvedValueOnce(false)
    await mount()
    expect(push.enablePush).not.toHaveBeenCalled()
    await interactAsync(async () => switchIn(rowTitled('Push notifications')).click())
    await settle()
    expect(push.enablePush).toHaveBeenCalledOnce()
    expect(pushState()).toBe('true')
    expect(toast).toHaveBeenCalledWith('Notifications on')
  })
})

describe('Settings → Reminders: a reply after the account changed', () => {
  it('the opening check of one account is not drawn for the next', async () => {
    const reply = deferred<boolean>()
    vi.mocked(push.syncPushSubscription).mockReturnValueOnce(reply.promise)
    // The next account's own check never answers in this test: only the late one could turn it on.
    vi.mocked(push.syncPushSubscription).mockReturnValueOnce(new Promise(() => {}))
    await mount()
    expect(pushState()).toBe('false')
    interact(() => useStore.setState({ user: { id: 'u2', name: 'Two' } }))
    await settle()
    reply.resolve(true)
    await settle()
    expect(pushState()).toBe('false')
    expect(rowTitled('Workout day reminder')).toBeFalsy()
  })

  it('a refusal for the account before is not said to the next one', async () => {
    const reply = deferred<boolean>()
    vi.mocked(push.syncPushSubscription).mockReturnValueOnce(
      reply.promise.then(() => Promise.reject(Object.assign(new Error('refused before'), { refused: true }))),
    )
    vi.mocked(push.syncPushSubscription).mockReturnValueOnce(new Promise(() => {}))
    await mount()
    interact(() => useStore.setState({ user: { id: 'u2', name: 'Two' } }))
    await settle()
    reply.resolve(true)
    await settle()
    expect(toast).not.toHaveBeenCalled()
  })

  it('turning push on for one account does not show it on, or say so, for the next', async () => {
    vi.mocked(push.syncPushSubscription).mockResolvedValue(false)
    const done = deferred<void>()
    vi.mocked(push.enablePush).mockReturnValueOnce(done.promise)
    await mount()
    await interactAsync(async () => switchIn(rowTitled('Push notifications')).click())
    interact(() => useStore.setState({ user: { id: 'u2', name: 'Two' } }))
    await settle()
    done.resolve()
    await settle()
    expect(pushState()).toBe('false')
    expect(toast).not.toHaveBeenCalledWith('Notifications on')
  })
})

describe('Settings → Reminders: missed-workout nudge', () => {
  const nudgeRow = () => row('Nudge me when I skip a planned workout')
  const toneRow = () => row('Nudge tone')
  const toggleNudge = () => interact(() => switchIn(nudgeRow()).click())
  const choose = (label: string) => {
    interact(() => requiredTestValue(toneRow()).click())
    const box = mountTopSheet(mounted)
    const option = [...box.querySelectorAll<HTMLButtonElement>('button.lrow')].find(
      (b) => b.querySelector('.lrow-t')?.textContent === label,
    )
    interact(() => requiredTestValue(option).click())
    unmountAll(mounted)
    box.remove()
  }

  it('is off by default, under the reminder, with no tone until it is on', async () => {
    await mount()
    expect(nudgeRow()).toBeTruthy()
    expect(toneRow()).toBeFalsy()
    expect(host.textContent).not.toContain('After 3 missed days in a row')
  })

  it('switches on, keeps the reminder as it was, and offers the three tones', async () => {
    await mount()
    toggleNudge()
    expect(useStore.getState().S.reminder).toMatchObject({ on: true, time: '08:00', nudge: true })
    expect(requiredTestValue(toneRow()).textContent).toContain('Friendly')
    expect(host.textContent).toContain('After 3 missed days in a row it goes quiet until your next workout.')
    choose('Drill sergeant')
    expect(useStore.getState().S.reminder?.tone).toBe('drill')
    expect(requiredTestValue(toneRow()).textContent).toContain('Drill sergeant')
    choose('Guilt trip')
    expect(useStore.getState().S.reminder?.tone).toBe('guilt')
    toggleNudge()
    expect(useStore.getState().S.reminder?.nudge).toBe(false)
    expect(toneRow()).toBeFalsy()
  })

  // VoiceOver finds these switches by name.
  it('names its switch, so it can be found without reading the row around it', async () => {
    await mount()
    expect(switchIn(nudgeRow()).getAttribute('aria-label')).toBe('Nudge me when I skip a planned workout')
  })

  it('is not offered while the reminder is off', async () => {
    useStore.setState({ S: { ...useStore.getState().S, reminder: { on: false, time: '08:00', nudge: true } } })
    await mount()
    expect(nudgeRow()).toBeFalsy()
  })
})
