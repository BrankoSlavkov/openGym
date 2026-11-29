/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it } from 'vite-plus/test'
import { mocks, status, mount, tap, btn, host } from './admin-coach/admin-coach.test-util.solid.tsx'

describe('AdminCoach — what the card refuses to show', () => {
  it('a job log is rendered as counts and outcomes only — no payload, prompt or proposal field is read', async () => {
    mocks.routes['/api/admin/coach'] = status({
      jobsToday: 2,
      recent: [
        { at: '2026-09-21T09:00:00Z', kind: 'create', trigger: 'scheduled', outcome: 'ready', ms: 42000 },
        { at: '2026-09-21T08:00:00Z', kind: 'review', trigger: 'manual', outcome: 'failed', ms: 1000 },
      ],
      lastError: { at: '2026-09-21T08:00:00Z', errorClass: 'auth', detail: 'the provider rejected the credential' },
    })
    await mount()
    const log = host.querySelector<HTMLElement>('.adm-log')
    expect(requiredTestValue(log).textContent).toContain('Plan · scheduled')
    expect(requiredTestValue(log).textContent).toContain('Review')
    expect(requiredTestValue(log).textContent).toContain('42 s')
    expect(host.textContent).toContain('The provider rejected the credential')
  })

  it('caps the log at ten rows however many the server sends', async () => {
    mocks.routes['/api/admin/coach'] = status({
      recent: Array.from({ length: 20 }, (_, i) => ({
        at: '2026-09-21T08:00:00Z',
        kind: 'create',
        outcome: 'ready',
        ms: 1000 + i,
      })),
    })
    await mount()
    expect(host.querySelectorAll<HTMLElement>('.adm-log-row')).toHaveLength(10)
  })

  it('ages every timestamp it shows, and says "never" rather than a blank when there is none', async () => {
    const ago = (ms: number) => new Date(Date.now() - ms).toISOString()
    mocks.routes['/api/admin/coach'] = status({
      lastSuccess: { at: ago(30 * 1000) },
      auth: { state: 'connected', type: 'apikey', account: 'ops@example.com', connectedAt: ago(3 * 86400 * 1000) },
      recent: [
        { at: ago(5 * 60 * 1000), kind: 'create', outcome: 'ready', ms: 1000 },
        { at: ago(3 * 3600 * 1000), kind: 'review', outcome: 'failed', ms: 0 },
      ],
    })
    await mount()
    expect(host.textContent).toContain('just now')
    expect(host.textContent).toContain('added 3 d ago')
    const rows = [...host.querySelectorAll<HTMLElement>('.adm-log-row')].map((r) => r.textContent)
    expect(rows[0]).toContain('5 min ago')
    expect(rows[1]).toContain('3 h ago')
    expect(rows[1]).not.toContain(' s') // ms: 0 must not print "0 s"

    mocks.routes['/api/admin/coach'] = status({ lastSuccess: null })
    await mount()
    expect(host.textContent).toContain('never')
  })

  it('names which KIND of credential is filed, not just that one is', async () => {
    mocks.routes['/api/admin/coach'] = status({
      provider: 'claude',
      auth: { state: 'connected', type: 'cli-token', account: 'boris', connectedAt: null },
    })
    await mount()
    expect(host.textContent).toContain('Connected as boris via Claude Code setup token')
  })

  it('says plainly when one personal account is already bound and everyone else is refused', async () => {
    mocks.routes['/api/admin/coach'] = status({
      provider: 'claude',
      boundUid: 'u1',
      auth: { state: 'connected', type: 'cli-token', account: 'boris', connectedAt: null },
    })
    await mount()
    expect(host.textContent).toContain('already in use by one profile')
    expect(host.textContent).toContain("nobody spends somebody else's subscription")
  })

  it('says when jobs do run as a separate unprivileged user', async () => {
    mocks.routes['/api/admin/coach'] = status({
      provider: 'claude',
      auth: { state: 'connected', type: 'cli-token', account: null, connectedAt: null },
      unprivileged: { ok: true, dropped: true, why: JSON.parse('null') as string },
    })
    await mount()
    expect(host.textContent).toContain('cannot read your data directory or secrets')
  })

  it('a failed test with no reason at all still says the provider did not answer', async () => {
    mocks.routes['/api/admin/coach/test'] = { ok: false }
    await mount()
    await tap(btn('Test the Coach'))
    expect(requiredTestValue(host.querySelector<HTMLElement>('.adm-result')).textContent).toContain(
      'No answer from the provider.',
    )
  })

  it('an unknown failure class is still named rather than printed as "undefined"', async () => {
    mocks.routes['/api/admin/coach'] = status({ lastError: { at: '2026-09-21T08:00:00Z', errorClass: undefined } })
    await mount()
    expect(requiredTestValue(host.querySelector<HTMLElement>('.adm-result.bad')).textContent).toContain('Failed')
    expect(host.textContent).not.toContain('undefined')
  })

  it('a blocked privilege drop is stated in red as "nothing runs", not folded into a hint', async () => {
    mocks.routes['/api/admin/coach'] = status({
      provider: 'claude',
      auth: { state: 'connected', type: 'cli-token', account: null, connectedAt: null },
      unprivileged: { ok: false, dropped: false, why: 'COACH_UID is not set' },
    })
    await mount()
    expect(host.textContent).toContain('Jobs are blocked: COACH_UID is not set')
    expect(host.textContent).toContain('Nothing runs until this is fixed.')
  })
})

describe('AdminCoach — readiness and the step count', () => {
  it('a reachable, credentialed, enabled provider reads ready', async () => {
    await mount()
    expect(requiredTestValue(host.querySelector<HTMLElement>('.adm-pill')).textContent).toBe('ready')
    expect(host.textContent).toContain('On · Claude · claude-sonnet-4')
    expect(host.querySelector<HTMLElement>('.adm-progress')).toBeFalsy()
  })

  it('an unreachable runtime reads not ready and points at the Test step', async () => {
    mocks.routes['/api/admin/coach'] = status({
      runtime: { ok: false, version: null, error: 'connect ECONNREFUSED', needsKey: false },
    })
    await mount()
    expect(requiredTestValue(host.querySelector<HTMLElement>('.adm-pill')).textContent).toBe('not ready')
    expect(host.textContent).toContain('the provider can’t be reached')
    expect(host.textContent).toContain('connect ECONNREFUSED')
  })

  it('counts and numbers only the steps this provider actually shows', async () => {
    // compatible: provider + endpoint + credential + model + test = 5.
    mocks.routes['/api/admin/coach'] = status({
      provider: 'compatible',
      baseUrl: null,
      model: null,
      auth: { state: 'optional' },
      lastSuccess: null,
    })
    await mount()
    expect([...host.querySelectorAll<HTMLElement>('.adm-step-t b')].map((e) => e.textContent)).toEqual([
      'Provider',
      'Endpoint',
      'Credential',
      'Model',
      'Test',
    ])
    expect(host.textContent).toContain('of 5 steps done')

    // fixture: nothing to point at and nothing to paste — provider + model + test.
    mocks.routes['/api/admin/coach'] = status({
      provider: 'fixture',
      model: null,
      auth: { state: 'not-required' },
      lastSuccess: null,
      runtime: { ok: true, version: 'fixture', error: null, needsKey: false },
    })
    await mount()
    expect([...host.querySelectorAll<HTMLElement>('.adm-step-t b')].map((e) => e.textContent)).toEqual([
      'Provider',
      'Model',
      'Test',
    ])
    // The numbers renumber with them: no gap where the skipped steps were.
    expect([...host.querySelectorAll<HTMLElement>('.adm-num')].map((e) => e.textContent)).toEqual(['', '2', '3'])
  })

  it('an undecryptable stored key gets its own state and its own fix, not "not connected"', async () => {
    mocks.routes['/api/admin/coach'] = status({ auth: { state: 'unreadable' } })
    await mount()
    expect(host.textContent).toContain("can't be decrypted")
    expect(host.textContent).toContain('secret')
    // …and the way out is offered, not just described.
    expect(btn('Add API key')).toBeTruthy()
  })
})
