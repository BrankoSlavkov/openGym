/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it } from 'vite-plus/test'
import { interactAsync } from '../test-mount.ts'
import {
  mocks,
  status,
  mount,
  tap,
  btn,
  removeConfirmed,
  chip,
  master,
  sent,
  openLastSheet,
  sheetBtn,
  host,
  sheetHost,
} from './admin-coach/admin-coach.test-util.solid.tsx'

describe('AdminCoach — loading and the env kill switch', () => {
  it('a failed status call toasts the reason and draws no card at all (no half-built admin surface)', async () => {
    mocks.routes['/api/admin/coach'] = new Error('admin session expired')
    await mount()
    expect(mocks.toast).toHaveBeenCalledWith('admin session expired')
    expect(host.textContent).toContain('Loading Coach status…')
    expect(master()).toBeFalsy()
    expect([...host.querySelectorAll<HTMLButtonElement>('button')]).toHaveLength(0)
  })

  it('COACH_DISABLED in the environment leaves no control on the screen — the switch is absent, not merely off', async () => {
    mocks.routes['/api/admin/coach'] = status({ disabledByEnv: true })
    await mount()
    expect(host.textContent).toContain('COACH_DISABLED')
    expect(master()).toBeFalsy()
    expect([...host.querySelectorAll<HTMLButtonElement>('button')]).toHaveLength(0)
    expect(sent('/api/admin/coach/config')).toHaveLength(0)
  })
})

describe('AdminCoach — the master switch (the only way the Coach is off for everyone)', () => {
  it('"Set up the Coach" turns it on and re-reads the status, and is the only button on the off screen', async () => {
    mocks.routes['/api/admin/coach'] = status({ enabled: false })
    await mount()
    expect([...host.querySelectorAll<HTMLButtonElement>('button')].map((b) => b.textContent)).toEqual([
      'Set up the Coach',
    ])

    mocks.routes['/api/admin/coach'] = status({ enabled: true })
    await tap(btn('Set up the Coach'))
    expect(sent('/api/admin/coach/config')).toEqual([
      { path: '/api/admin/coach/config', method: 'POST', body: { enabled: true } },
    ])
    // The screen re-reads rather than trusting its own optimism.
    expect(sent('/api/admin/coach')).toHaveLength(2)
    expect(master()).toBeTruthy()
  })

  it('switching it off posts enabled:false and the whole wizard disappears with it', async () => {
    await mount()
    mocks.routes['/api/admin/coach'] = status({ enabled: false })
    await tap(master())
    expect(sent('/api/admin/coach/config')[0].body).toEqual({ enabled: false })
    expect(host.textContent).toContain('nobody sees it anywhere in the app')
    expect(host.querySelector<HTMLElement>('.adm-step')).toBeFalsy()
  })

  it('a refused change is NOT applied locally — the switch stays where the server left it and says why', async () => {
    await mount()
    expect(requiredTestValue(master()).getAttribute('aria-checked')).toBe('true')
    mocks.routes['/api/admin/coach/config'] = new Error('config file is read-only')
    await tap(master())
    expect(mocks.toast).toHaveBeenCalledWith('config file is read-only')
    expect(requiredTestValue(master()).getAttribute('aria-checked')).toBe('true')
    // A failed write must not trigger a re-read that could look like success.
    expect(sent('/api/admin/coach')).toHaveLength(1)
  })
})

describe('AdminCoach — removing the stored credential (irreversible: the key is never shown again)', () => {
  it('posts the ACTIVE provider id to /disconnect, says so, and re-reads', async () => {
    await mount()
    mocks.routes['/api/admin/coach'] = status({ auth: { state: 'none' } })
    await removeConfirmed()
    expect(sent('/api/admin/coach/disconnect')).toEqual([
      { path: '/api/admin/coach/disconnect', method: 'POST', body: { provider: 'anthropic' } },
    ])
    expect(mocks.toast).toHaveBeenCalledWith('Credential removed')
    expect(sent('/api/admin/coach')).toHaveLength(2)
    expect(host.textContent).toContain('Paste either a Claude Code setup token')
  })

  it('removes the credential of whichever provider is active, not a hard-coded one', async () => {
    mocks.routes['/api/admin/coach'] = status({ provider: 'openai' })
    await mount()
    await removeConfirmed()
    expect(sent('/api/admin/coach/disconnect')[0].body).toEqual({ provider: 'openai' })
  })

  it("a failed removal reports the server's reason and never claims the credential is gone", async () => {
    await mount()
    mocks.routes['/api/admin/coach/disconnect'] = new Error('data directory is read-only')
    await removeConfirmed()
    expect(mocks.toast).toHaveBeenCalledWith('data directory is read-only')
    expect(mocks.toast).not.toHaveBeenCalledWith('Credential removed')
    expect(sent('/api/admin/coach')).toHaveLength(1)
    // The card still shows the credential as connected, because it still is.
    expect(host.textContent).toContain('ops@example.com')
  })

  // Every other irreversible action in this app (Settings → Reset everything, Sign out
  // everywhere, Disconnect from your server, even removing one gym card) asks first. Until
  // 2026-09-22 this one did not: a single tap destroyed a credential the server never shows
  // again. It asks now, in red, and nothing is posted until the dialog is confirmed.
  it('asks before removing the credential, and posts only on confirm', async () => {
    await mount()
    const before = sent('/api/admin/coach/disconnect').length
    await tap(btn('Remove'))
    expect(sent('/api/admin/coach/disconnect')).toHaveLength(before) // not yet
    await openLastSheet()
    expect(sheetHost.querySelector('h3')?.textContent).toBe('Remove this credential?')
    expect(sheetBtn('Remove')?.classList.contains('danger')).toBe(true)
    expect(sheetHost.textContent).toContain('cannot be recovered')
    await tap(sheetBtn('Remove'))
    expect(sent('/api/admin/coach/disconnect')).toHaveLength(before + 1)
    expect(mocks.toast).toHaveBeenCalledWith('Credential removed')
  })

  // The button wore `danger` as a bare prop, which Button handed to the DOM as an attribute:
  // no red, and a React warning on every render.
  it('the Remove button itself is red, like every other destructive button', async () => {
    await mount()
    expect(requiredTestValue(btn('Remove')).classList.contains('danger')).toBe(true)
    expect(requiredTestValue(btn('Remove')).hasAttribute('danger')).toBe(false)
  })
})

describe('AdminCoach — switching provider', () => {
  it("posts the chip's provider id and drops the previous test result with it", async () => {
    await mount()
    await tap(btn('Test the Coach'))
    expect(host.textContent).toContain('Passed')

    mocks.routes['/api/admin/coach'] = status({ provider: 'openai', model: 'gpt-4o' })
    await tap(chip('OpenAI-compatible'))
    expect(requiredTestValue(sent('/api/admin/coach/config').at(-1)).body).toEqual({ provider: 'compatible' })
    // A "Passed" banner from the provider you just switched away from would be a lie.
    expect(host.querySelector<HTMLElement>('.adm-result')).toBeFalsy()
  })

  it('marks the providers that already hold a key, so switching is visibly not a reset', async () => {
    await mount()
    expect(requiredTestValue(chip('Claude')).textContent).toContain('key saved')
    expect(requiredTestValue(chip('OpenAI')).textContent).not.toContain('key saved')
  })
})

describe('AdminCoach — the connection test', () => {
  it('shows "Asking the provider…" while the round trip is in flight, then the result', async () => {
    let release: () => void
    mocks.routes['/api/admin/coach/test'] = () =>
      new Promise((r) => {
        release = () => r({ ok: true, version: 'claude-sonnet-4' })
      })
    await mount()
    await interactAsync(async () => {
      requiredTestValue(btn('Test the Coach')).click()
    })
    expect(host.textContent).toContain('Asking the provider…')
    await interactAsync(async () => {
      release()
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(host.textContent).toContain('Passed')
    expect(mocks.toast).toHaveBeenCalledWith('Coach test passed')
  })

  it('a provider refusal keeps its own reason on screen, where the toast cannot outrun it', async () => {
    mocks.routes['/api/admin/coach/test'] = { ok: false, error: '401 invalid x-api-key' }
    await mount()
    await tap(btn('Test the Coach'))
    expect(mocks.toast).toHaveBeenCalledWith('Test failed')
    const result = host.querySelector<HTMLElement>('.adm-result')
    expect(requiredTestValue(result).className).toContain('bad')
    expect(requiredTestValue(result).textContent).toContain('401 invalid x-api-key')
  })

  it('a thrown request (proxy timeout, 502) is reported inline too, not swallowed', async () => {
    mocks.routes['/api/admin/coach/test'] = new Error('HTTP 502')
    await mount()
    await tap(btn('Test the Coach'))
    expect(requiredTestValue(host.querySelector<HTMLElement>('.adm-result')).textContent).toContain('HTTP 502')
    expect(mocks.toast).toHaveBeenCalledWith('HTTP 502')
    // A throw must not leave the step claiming a pass.
    expect(requiredTestValue(host.querySelector<HTMLElement>('.adm-result')).className).toContain('bad')
  })

  it('refuses to spend a round trip with no credential, and names the step to finish', async () => {
    mocks.routes['/api/admin/coach'] = status({ auth: { state: 'none' } })
    await mount()
    expect(requiredTestValue(btn('Test the Coach')).disabled).toBe(true)
    expect(host.textContent).toContain('Finish the Credential step first.')
    await tap(btn('Test the Coach'))
    expect(sent('/api/admin/coach/test')).toHaveLength(0)
  })

  it('a compatible endpoint with no base URL blocks the test on the endpoint, not the credential', async () => {
    mocks.routes['/api/admin/coach'] = status({
      provider: 'compatible',
      baseUrl: null,
      model: null,
      auth: { state: 'optional' },
    })
    await mount()
    expect(requiredTestValue(btn('Test the Coach')).disabled).toBe(true)
    expect(host.textContent).toContain('Finish the Endpoint step first.')
    expect(host.textContent).not.toContain('Finish the Credential step first.')
  })
})
