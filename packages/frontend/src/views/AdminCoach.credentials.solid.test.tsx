/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it } from 'vite-plus/test'
import {
  mocks,
  status,
  mount,
  tap,
  btn,
  sent,
  blurWith,
  openLastSheet,
  sheetBtn,
  sheetFields,
  host,
} from './admin-coach/admin-coach.test-util.solid.tsx'

type CoachStatus = import('../generated/models/index.ts').AdminCoach

describe("AdminCoach — daily caps (what bounds the spend on the operator's account)", () => {
  const capFields = () => [...host.querySelectorAll<HTMLInputElement>('input.num')]

  it('changing the per-user cap sends BOTH caps, so the other one is not dropped by the merge', async () => {
    await mount()
    await blurWith(capFields()[0], '12')
    expect(sent('/api/admin/coach/config')).toEqual([
      { path: '/api/admin/coach/config', method: 'POST', body: { caps: { perProfileDaily: 12, instanceDaily: 50 } } },
    ])
  })

  it('changing the instance cap likewise carries the per-user one through untouched', async () => {
    await mount()
    await blurWith(capFields()[1], '400')
    expect(sent('/api/admin/coach/config')[0].body).toEqual({ caps: { perProfileDaily: 5, instanceDaily: 400 } })
  })

  it('an unchanged cap writes nothing', async () => {
    await mount()
    await blurWith(capFields()[0], '5')
    expect(sent('/api/admin/coach/config')).toHaveLength(0)
  })

  // `0 means no limit` is what the card says one line above these boxes, and a number input
  // hands back "" for anything it cannot parse. Until 2026-09-22 emptying the box to retype and
  // clicking away wrote 0: the daily cap on the operator's API key, gone in one blur with no
  // confirmation and no toast. An empty box is no change now, the stored value comes back into
  // it, and removing the cap takes typing an explicit 0.
  it('emptying a cap box writes nothing and puts the stored value back', async () => {
    await mount()
    await blurWith(capFields()[0], '')
    expect(sent('/api/admin/coach/config')).toHaveLength(0)
    expect(capFields()[0].value).toBe('5')
    await blurWith(capFields()[1], '   ')
    expect(sent('/api/admin/coach/config')).toHaveLength(0)
    expect(capFields()[1].value).toBe('50')
  })

  it('an explicit 0 still removes the cap, because that is what the hint promises', async () => {
    await mount()
    await blurWith(capFields()[0], '0')
    expect(sent('/api/admin/coach/config')[0].body).toEqual({ caps: { perProfileDaily: 0, instanceDaily: 50 } })
  })

  it('the community-medians switch is a separate write and does not carry the caps with it', async () => {
    await mount()
    const switches = [...host.querySelectorAll<HTMLElement>('[role="switch"]')]
    // the card's on/off, community medians, web research (coach-146)
    expect(switches).toHaveLength(3)
    await tap(switches[1])
    expect(sent('/api/admin/coach/config')[0].body).toEqual({ community: true })
  })

  it('web research is its own switch and write (coach-146)', async () => {
    await mount()
    const switches = [...host.querySelectorAll<HTMLElement>('[role="switch"]')]
    await tap(switches[2])
    expect(sent('/api/admin/coach/config')[0].body).toEqual({ web: true })
  })
})

describe('AdminCoach — Claude Code setup token sheet', () => {
  const openToken = async () => {
    mocks.routes['/api/admin/coach'] = status({ auth: { state: 'none' } })
    await mount()
    await tap(btn('Add Claude Code token'))
    return openLastSheet()
  }

  it('saves a trimmed token and account, closes, and makes the card re-read the status', async () => {
    const { close } = await openToken()
    const [token, account] = sheetFields()
    await blurWith(token, '  sk-ant-oat-secret  ')
    await blurWith(account, '  ops@example.com  ')
    await tap(sheetBtn('Save token'))
    expect(sent('/api/admin/coach/connect')).toEqual([
      {
        path: '/api/admin/coach/connect',
        method: 'POST',
        body: { type: 'cli-token', token: 'sk-ant-oat-secret', account: 'ops@example.com' },
      },
    ])
    expect(close).toHaveBeenCalledTimes(1)
    expect(sent('/api/admin/coach')).toHaveLength(2)
  })

  it('will not post a whitespace-only token', async () => {
    await openToken()
    await blurWith(sheetFields()[0], '   ')
    expect(requiredTestValue(sheetBtn('Save token')).disabled).toBe(true)
    await tap(sheetBtn('Save token'))
    expect(sent('/api/admin/coach/connect')).toHaveLength(0)
  })

  it('a refused token keeps the sheet open with the token still in the box, so it is not lost', async () => {
    mocks.routes['/api/admin/coach/connect'] = new Error('anthropic does not take a credential of type "cli-token"')
    const { close } = await openToken()
    await blurWith(sheetFields()[0], 'sk-ant-oat-secret')
    await tap(sheetBtn('Save token'))
    expect(mocks.toast).toHaveBeenCalledWith('anthropic does not take a credential of type "cli-token"')
    expect(close).not.toHaveBeenCalled()
    expect(sheetFields()[0].value).toBe('sk-ant-oat-secret')
    expect(requiredTestValue(sheetBtn('Save token')).disabled).toBe(false) // retryable
  })

  it('the token box is a password field — a pasted subscription token is not left on screen', async () => {
    await openToken()
    expect(sheetFields()[0].type).toBe('password')
  })

  it('a token the server only filed is reported as saved, not as connected', async () => {
    mocks.routes['/api/admin/coach/connect'] = { ok: true }
    await openToken()
    await blurWith(sheetFields()[0], 'sk-ant-oat-secret')
    await tap(sheetBtn('Save token'))
    expect(mocks.toast).toHaveBeenLastCalledWith('Token saved')
  })

  it('a token the server also verified is reported as connected', async () => {
    mocks.routes['/api/admin/coach/connect'] = { ok: true, test: { ok: true } }
    await openToken()
    await blurWith(sheetFields()[0], 'sk-ant-oat-secret')
    await tap(sheetBtn('Save token'))
    expect(mocks.toast).toHaveBeenLastCalledWith('Connected')
  })

  // The sheet clears `busy` only by going away: the success path closes instead of resetting it.
  // Harmless in the app (close unmounts the sheet) and pinned here so a change to either half
  // of that pairing is noticed.
  it('clears the typed token on a successful save', async () => {
    await openToken()
    await blurWith(sheetFields()[0], 'sk-ant-oat-secret')
    await tap(sheetBtn('Save token'))
    expect(sheetFields()[0].value).toBe('')
  })
})

describe('AdminCoach — API key sheet', () => {
  const openKey = async (over: Partial<CoachStatus> = {}) => {
    mocks.routes['/api/admin/coach'] = status({ auth: { state: 'none' }, ...over })
    await mount()
    await tap(btn(over.provider === 'compatible' ? 'Add API key (optional)' : 'Add API key'))
    return openLastSheet()
  }

  it('saves the trimmed key as an apikey credential, closes and re-reads', async () => {
    const { close } = await openKey()
    await blurWith(sheetFields()[0], '  sk-ant-api03-xyz  ')
    await tap(sheetBtn('Save key'))
    expect(sent('/api/admin/coach/connect')).toEqual([
      { path: '/api/admin/coach/connect', method: 'POST', body: { type: 'apikey', token: 'sk-ant-api03-xyz' } },
    ])
    expect(close).toHaveBeenCalledTimes(1)
    expect(sheetFields()[0].value).toBe('')
  })

  it('a key the server could verify says so; one it only filed says only that', async () => {
    mocks.routes['/api/admin/coach/connect'] = { ok: true, test: { ok: true } }
    await openKey()
    await blurWith(sheetFields()[0], 'sk-good')
    await tap(sheetBtn('Save key'))
    expect(mocks.toast).toHaveBeenLastCalledWith('Key saved and tested')
  })

  it('a refused key keeps the sheet open and the key in the box', async () => {
    mocks.routes['/api/admin/coach/connect'] = new Error('no token supplied')
    const { close } = await openKey()
    await blurWith(sheetFields()[0], 'sk-bad')
    await tap(sheetBtn('Save key'))
    expect(close).not.toHaveBeenCalled()
    expect(sheetFields()[0].value).toBe('sk-bad')
    expect(mocks.toast).toHaveBeenCalledWith('no token supplied')
  })

  it('an endpoint whose key is optional still refuses to post an empty one', async () => {
    await openKey({ provider: 'compatible', baseUrl: 'http://ollama:11434', model: null })
    expect(requiredTestValue(sheetBtn('Save key')).disabled).toBe(true)
    await tap(sheetBtn('Save key'))
    expect(sent('/api/admin/coach/connect')).toHaveLength(0)
  })

  it('"Replace key" on a connected provider posts a plain replacement, with no disconnect first', async () => {
    await mount()
    await tap(btn('Replace key'))
    const { close } = await openLastSheet()
    await blurWith(sheetFields()[0], 'sk-new')
    await tap(sheetBtn('Save key'))
    expect(sent('/api/admin/coach/connect')[0].body).toEqual({ type: 'apikey', token: 'sk-new' })
    expect(sent('/api/admin/coach/disconnect')).toHaveLength(0)
    expect(close).toHaveBeenCalledTimes(1)
  })
})
