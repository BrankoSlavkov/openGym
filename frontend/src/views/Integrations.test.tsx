// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// @vitest-environment happy-dom
// Settings → Integrations (v1.4.4): the cards by platform and server, the webhook add / test /
// retry / disconnect flow against a mocked API, and the way in from the Settings search.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  user: null,
  config: null,
  health: null,
  sheets: [],
  navs: [],
  toast: null,
  calls: [],
  answers: {},
  confirm: null,
  menu: null,
}))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({ S: {}, user: mocks.user, config: mocks.config })
  const useStore = (selector) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: mocks.toast,
    openSheet: (render) => {
      mocks.sheets.push(render)
      return { close: vi.fn() }
    },
  })
  const useUI = (selector) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({
  useNavigate:
    () =>
    (...a) =>
      mocks.navs.push(a),
  useLocation: () => ({ pathname: '/settings/integrations', search: mocks.search || '' }),
}))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(async (path, opts) => {
    const body = opts?.body ? JSON.parse(opts.body) : null
    mocks.calls.push([path.split('?')[0], body])
    const a = mocks.answers[path.split('?')[0]]
    if (a instanceof Error) throw a
    return typeof a === 'function' ? a(body) : (a ?? {})
  }),
  appBase: () => '/',
}))
vi.mock('../lib/demo.ts', () => ({ DEMO: false }))
vi.mock('../lib/clipboard.ts', () => ({ copyText: vi.fn(async () => true) }))
vi.mock('../sheets.tsx', () => ({
  importFromApp: vi.fn(),
  importFromHevy: vi.fn(),
  confirmSheet: (o) => {
    mocks.confirm = o
  },
  menuSheet: (o) => {
    mocks.menu = o
  },
}))
vi.mock('../components/CsvExportSheet.tsx', () => ({ csvExportSheet: vi.fn() }))

import IntegrationsPage from './Integrations.tsx'

let host, root, sheetHost, sheetRoot
beforeEach(() => {
  Object.assign(mocks, {
    search: '',
    user: null,
    config: null,
    health: null,
    sheets: [],
    navs: [],
    calls: [],
    answers: {},
    confirm: null,
    menu: null,
    toast: vi.fn(),
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  sheetHost = document.createElement('div')
  document.body.appendChild(sheetHost)
  sheetRoot = createRoot(sheetHost)
})
afterEach(() => {
  act(() => {
    root.unmount()
    sheetRoot.unmount()
  })
  host.remove()
  sheetHost.remove()
})

const mount = async (props = {}) => {
  await act(async () => {
    root.render(<IntegrationsPage {...props} />)
  })
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}
const card = (id) => host.querySelector(`[data-card="${id}"]`)
const pill = (id) => card(id)?.querySelector('.intg-pill')?.textContent
const action = (id) => card(id)?.querySelector('.intg-act')
const closeSheet = vi.fn()
const showSheet = async () => {
  await act(async () => {
    sheetRoot.render(<>{mocks.sheets.at(-1)(closeSheet)}</>)
  })
  await act(async () => {
    await Promise.resolve()
  })
}
const sheetBtn = (text) => [...sheetHost.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const type = (input, v) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })

describe('the cards', () => {
  it('signed in on a server without webhooks: no card, unless you run the place', async () => {
    mocks.user = { id: 'u1' }
    await mount()
    expect(card('webhook')).toBeNull()
    mocks.user = { id: 'u1', admin: true }
    await mount()
    expect(pill('webhook')).toBe('Off')
    void act(() => action('webhook').click())
    await showSheet()
    expect(sheetHost.textContent).toContain('INTEGRATIONS=webhook')
  })
})

describe('webhooks', () => {
  const conn = (over) => ({
    id: 'c_1',
    provider: 'webhook',
    label: 'Home Assistant',
    events: ['workout.finished'],
    paused: false,
    status: 'connected',
    info: { url: 'https://ha.example.com/api/webhook/…7f3a' },
    lastOk: Date.now() - 3600_000,
    lastError: null,
    failed: 0,
    ...over,
  })
  beforeEach(() => {
    mocks.user = { id: 'u1', name: 'Dana' }
    mocks.config = { integrations: { providers: ['webhook'] } }
  })

  it('connect: the URL is checked here first, then the server answers with the secret, shown once', async () => {
    mocks.answers['/api/integrations'] = { providers: [{ id: 'webhook', max: 10 }], connections: [] }
    mocks.answers['/api/integrations/connect'] = { connection: conn(), reveal: { secret: 'ogwh_abc123' } }
    await mount()
    expect(pill('webhook')).toBe('Off')
    expect(action('webhook').textContent).toBe('Connect')
    void act(() => action('webhook').click())
    await showSheet()
    const [url, name] = sheetHost.querySelectorAll('input')
    await Promise.resolve(type(url, 'http://192.168.1.5:8123/api/webhook/x'))
    await act(async () => {
      sheetBtn('Add webhook').click()
    })
    expect(sheetHost.querySelector('[role="alert"]').textContent).toBe('It has to start with https://.')
    expect(mocks.calls.some((c) => c[0] === '/api/integrations/connect')).toBe(false)
    // The problem sits under the URL it is about and is tied to it (Integrations pass, I8).
    expect(url.getAttribute('aria-invalid')).toBe('true')
    expect(url.getAttribute('aria-describedby')).toBe(sheetHost.querySelector('[role="alert"]').id)
    expect(url.nextElementSibling.getAttribute('role')).toBe('alert')
    expect(sheetHost.querySelector('label[for="intg-url"]').textContent).toBe('Webhook URL')
    await Promise.resolve(type(url, 'https://ha.example.com/api/webhook/opengym-7f3a'))
    await Promise.resolve(type(name, 'Home Assistant'))
    // Records too, on top of the default.
    void act(() =>
      [...sheetHost.querySelectorAll('.lrow')]
        .find((r) => r.textContent.includes('New personal record'))
        .querySelector('[role="switch"]')
        .click(),
    )
    await act(async () => {
      sheetBtn('Add webhook').click()
    })
    const sent = mocks.calls.find((c) => c[0] === '/api/integrations/connect')[1]
    expect(sent).toEqual({
      provider: 'webhook',
      url: 'https://ha.example.com/api/webhook/opengym-7f3a',
      label: 'Home Assistant',
      events: ['workout.finished', 'workout.pr'],
    })
    expect(sheetHost.querySelector('.intg-secret').textContent).toBe('ogwh_abc123')
    expect(sheetHost.textContent).toContain('You will see it only now')
  })

  it('the server refusing a URL is said in plain words', async () => {
    mocks.answers['/api/integrations'] = { providers: [{ id: 'webhook', max: 10 }], connections: [] }
    mocks.answers['/api/integrations/connect'] = Object.assign(
      new Error('url points at a private address (your admin can allow the home network)'),
      { status: 400, code: 'url' },
    )
    await mount()
    void act(() => action('webhook').click())
    await showSheet()
    await Promise.resolve(type(sheetHost.querySelector('input'), 'https://10.0.0.5/hook'))
    await act(async () => {
      sheetBtn('Add webhook').click()
    })
    expect(sheetHost.querySelector('[role="alert"]').textContent).toBe(
      'Your server said no to that URL: url points at a private address (your admin can allow the home network)',
    )
  })

  it('a webhook that needs attention: test, retry and disconnect from its sheet', async () => {
    const broken = conn({
      status: 'attention',
      failed: 2,
      lastError: { at: Date.now() - 60000, msg: 'The receiver answered 503.' },
    })
    mocks.answers['/api/integrations'] = { providers: [{ id: 'webhook', max: 10 }], connections: [broken] }
    mocks.answers['/api/integrations/retry'] = { requeued: 2, connection: conn() }
    mocks.answers['/api/integrations/test'] = { ok: true, status: 204, connection: conn() }
    mocks.answers['/api/integrations/disconnect'] = { ok: true }
    await mount()
    expect(pill('webhook')).toBe('Needs attention')
    expect(action('webhook').textContent).toBe('Manage')
    void act(() => action('webhook').click())
    await showSheet()
    expect(sheetHost.textContent).toContain('ha.example.com/api/webhook/…7f3a')
    void act(() =>
      [...sheetHost.querySelectorAll('.lrow')].find((r) => r.textContent.includes('Home Assistant')).click(),
    )
    await showSheet()
    expect(sheetHost.textContent).toContain('The receiver answered 503.')
    await act(async () => {
      sheetBtn('Retry').click()
    })
    expect(mocks.calls.find((c) => c[0] === '/api/integrations/retry')[1]).toEqual({ id: 'c_1' })
    expect(mocks.toast).toHaveBeenCalledWith('Sending again')
    expect(sheetHost.textContent).not.toContain('The receiver answered 503.')
    await act(async () => {
      sheetBtn('Send test event').click()
    })
    expect(mocks.toast).toHaveBeenCalledWith('Test event delivered')
    // Disconnect is the last thing in the sheet, a red row in a group of its own (P4, P6).
    const btns = [...sheetHost.querySelectorAll('button')]
    expect(btns[btns.length - 1]).toBe(sheetBtn('Disconnect'))
    expect(sheetBtn('Disconnect').closest('.intg-end')).toBeTruthy()
    expect(sheetBtn('Disconnect').classList.contains('danger')).toBe(true)
    void act(() => sheetBtn('Disconnect').click())
    expect(mocks.confirm.title).toBe('Disconnect this webhook?')
    await act(async () => {
      await mocks.confirm.onConfirm()
    })
    expect(mocks.calls.find((c) => c[0] === '/api/integrations/disconnect')[1]).toEqual({ id: 'c_1' })
    expect(mocks.toast).toHaveBeenCalledWith('Webhook removed')
  })

  it('switching the last event off is refused here, before it reaches the server', async () => {
    mocks.answers['/api/integrations'] = { providers: [{ id: 'webhook', max: 10 }], connections: [conn()] }
    await mount()
    void act(() => action('webhook').click())
    await showSheet()
    void act(() =>
      [...sheetHost.querySelectorAll('.lrow')].find((r) => r.textContent.includes('Home Assistant')).click(),
    )
    await showSheet()
    void act(() =>
      [...sheetHost.querySelectorAll('.lrow')]
        .find((r) => r.textContent.includes('Workout finished'))
        .querySelector('[role="switch"]')
        .click(),
    )
    expect(mocks.toast).toHaveBeenCalledWith('Pick at least one thing to send.')
    expect(mocks.calls.some((c) => c[0] === '/api/integrations/update')).toBe(false)
  })
})
