/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Account → Password and Sign-in e-mail in Solid (#118; were in PasswordAuth.test.tsx,
// migration-plan.md, D1): the row that sets, changes or removes a password — removing behind the same
// proof step adding a passkey uses — and the sign-in e-mail. The API is a stand-in; what each form
// sends, and what it says back, is the point.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useUI } from '../../store/useUI.ts'
import { normalizeEmail } from '../../../../api/password.ts'
import { accountScope } from '../../data/account-auth.solid.ts'
import type { GetAccountPassword200 } from '../../generated/models/index.ts'
import {
  alertText,
  button,
  byPlaceholder,
  calls,
  click,
  fail,
  mount,
  named,
  net,
  resetAccount,
  settle,
  submit,
  tapRow,
  titles,
  topSheet,
  type,
  unmountAll,
  unmountLast,
  type Proof,
} from '../account/account.test-util.tsx'
import { passwordError, looksLikeEmail } from './password-core.ts'
import { PasswordRow } from './PasswordRow.solid.tsx'
import { PasswordSheet } from './PasswordSheet.solid.tsx'
import { EmailSheet } from './EmailSheet.solid.tsx'

vi.mock('../../lib/api.ts', async (orig) => (await import('../account/account-net.test-util.ts')).apiMock(await orig()))

beforeEach(() => resetAccount())
afterEach(unmountAll)

const subs = (host: ParentNode) => [...host.querySelectorAll<HTMLElement>('.lrow-s')].map((e) => e.textContent)
const status = (s: GetAccountPassword200) => {
  net.answers['GET /api/account/password'] = s
}
const row = async () => {
  const scope = accountScope()
  const host = mount(() => <PasswordRow scope={scope} />)
  await settle()
  return host
}
const sheet = (s: GetAccountPassword200) => {
  const close = vi.fn()
  const done = vi.fn()
  const scope = accountScope()
  const host = mount(() => <PasswordSheet scope={scope} status={s} close={close} done={done} />)
  return { host, close, done }
}

describe('passwordError', () => {
  it('words each server code, and a pause with how long it lasts', () => {
    expect(passwordError(fail(401, { code: 'bad-credentials' }))).toBe('Wrong name, e-mail or password.')
    expect(passwordError(fail(400, { code: 'email-invalid' }))).toBe('That is not an e-mail address.')
    expect(passwordError(fail(409, { code: 'email-taken' }))).toBe('Another profile already uses this e-mail address.')
    expect(passwordError(fail(400, { code: 'too-common' }))).toMatch(/too easy to guess/)
    expect(passwordError(fail(400, { code: 'too-short' }))).toBe('Use at least 10 characters.')
    expect(passwordError(fail(409, { code: 'last-way-in' }))).toMatch(/only way into your profile/)
    expect(passwordError(fail(429, { code: 'locked', retryAfter: 120 }))).toBe(
      'Too many attempts. Try again in 2 minutes.',
    )
    expect(passwordError(fail(429, { code: 'locked', retryAfter: 30 }))).toBe(
      'Too many attempts. Try again in 30 seconds.',
    )
    expect(passwordError(fail(500, { error: 'server error' }))).toBe('server error')
  })
})

describe('Settings → Password', () => {
  it('shows whether a password is set, and nothing when a first one could not be confirmed here', async () => {
    status({ set: true, setAt: null, passkeys: 1, name: 'Ana', nameTaken: false })
    const host = await row()
    expect(titles(host)[0]).toBe('Password')
    expect(subs(host)[0]).toBe('Set · sign in as “Ana”')
    status({ set: false, setAt: null, passkeys: 1, name: 'Ana', nameTaken: false })
    net.webauthn = false
    const none = await row()
    expect(none.textContent).toBe('')
  })

  it('the sign-in e-mail sits right under the password, with the address when there is one', async () => {
    status({ set: true, setAt: null, passkeys: 1, name: 'Ana', nameTaken: false, email: 'ana@example.com' })
    const host = await row()
    expect(titles(host)).toEqual(['Password', 'Sign-in e-mail'])
    expect(subs(host)[1]).toBe('Sign in with “ana@example.com” instead of your name')
    status({ set: true, setAt: null, passkeys: 0, name: 'Ana', nameTaken: false, email: null })
    const unset = await row()
    expect(subs(unset)[1]).toBe('Not set. Lets you sign in with an e-mail instead of your name.')
    await tapRow(unset, 'Sign-in e-mail')
    expect(topSheet().querySelector('h3')?.textContent).toBe('Add a sign-in e-mail')
  })

  it('the sign-in e-mail row needs a password, and a saved address without one says it does not sign in', async () => {
    status({ set: false, setAt: null, passkeys: 1, name: 'Ana', nameTaken: false, email: null })
    expect(titles(await row())).toEqual(['Password'])
    status({ set: false, setAt: null, passkeys: 1, name: 'Ana', nameTaken: true, email: null })
    const blocked = await row()
    expect(titles(blocked)).toEqual(['Password'])
    expect(subs(blocked)[0]).toBe('Another profile already signs in with this name.')
    expect(blocked.querySelector('button.lrow')).toBeNull() // no sheet to open
    status({ set: false, setAt: null, passkeys: 1, name: 'Ana', nameTaken: false, email: 'ana@example.com' })
    const kept = await row()
    expect(titles(kept)).toEqual(['Password', 'Sign-in e-mail'])
    expect(subs(kept)[1]).toBe('“ana@example.com” is saved, but signs in only once this profile has a password.')
  })

  it('a row that found the server down asks again once the store hears from it', async () => {
    net.answers['GET /api/account/password'] = fail(502)
    const host = await row()
    expect(host.textContent).toBe('')
    status({ set: true, setAt: null, passkeys: 1, name: 'Ana', nameTaken: false })
    const { useStore } = await import('../../store/useStore.ts')
    useStore.setState({ sync: { ...useStore.getState().sync, lastSynced: Date.now() } as never })
    await settle()
    expect(titles(host)[0]).toBe('Password')
  })

  it('a first password is confirmed with the passkey and sent with its assertion', async () => {
    const { host, close, done } = sheet({ set: false, passkeys: 1, name: 'Ana' })
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    type(byPlaceholder(host, 'New password'), 'correct horse battery')
    type(byPlaceholder(host, 'Repeat the password'), 'correct horse battery')
    await submit(host)
    expect(net.passkeyAssertion).toHaveBeenCalled()
    expect(net.calls.at(-1)).toEqual({
      path: '/api/account/password',
      method: 'POST',
      body: { next: 'correct horse battery', cid: 'c1', credential: { id: 'k1' } },
    })
    expect(close).toHaveBeenCalled()
    expect(done).toHaveBeenCalled()
    expect(net.toast).toHaveBeenCalledWith('Password saved. You’re now signed out everywhere else.')
  })

  it('a too-short or mistyped new password is caught before any prompt or request', async () => {
    const { host } = sheet({ set: false, passkeys: 1, name: 'Ana' })
    type(byPlaceholder(host, 'New password'), 'short')
    type(byPlaceholder(host, 'Repeat the password'), 'short')
    await submit(host)
    expect(alertText(host)).toBe('Use at least 10 characters.')
    type(byPlaceholder(host, 'New password'), 'correct horse battery')
    await submit(host)
    expect(alertText(host)).toBe('The two passwords are not the same.')
    expect(net.passkeyAssertion).not.toHaveBeenCalled()
    expect(net.calls).toEqual([])
  })

  it('a change sends the current password; a wrong one is said on the sheet', async () => {
    net.answers['POST /api/account/password'] = fail(403, { code: 'current-wrong' })
    const { host, close } = sheet({ set: true, passkeys: 0, name: 'Ana' })
    type(byPlaceholder(host, 'Current password'), 'old passphrase here')
    type(byPlaceholder(host, 'New password'), 'a brand new passphrase')
    type(byPlaceholder(host, 'Repeat the password'), 'a brand new passphrase')
    await submit(host)
    expect(net.calls.at(-1)?.body).toEqual({ next: 'a brand new passphrase', current: 'old passphrase here' })
    expect(net.passkeyAssertion).not.toHaveBeenCalled()
    expect(alertText(host)).toBe('Your current password is not right.')
    expect(close).not.toHaveBeenCalled()
    expect(button(host, 'Remove password')).toBeUndefined()
    expect(button(host, 'Forgot it? Confirm with your passkey instead')).toBeUndefined()
  })

  it('a forgotten password is replaced with the passkey instead', async () => {
    const { host, close } = sheet({ set: true, passkeys: 1, name: 'Ana' })
    type(byPlaceholder(host, 'New password'), 'a brand new passphrase')
    type(byPlaceholder(host, 'Repeat the password'), 'a brand new passphrase')
    await click(host, 'Forgot it? Confirm with your passkey instead')
    expect(net.calls.at(-1)?.body).toEqual({ next: 'a brand new passphrase', cid: 'c1', credential: { id: 'k1' } })
    expect(close).toHaveBeenCalled()
  })
})

/* Removing the password asks for the proof setting one does (proveOwner in api/server.js): the
   password itself or a passkey of this profile, on the sheet that says what removing means. */
describe('Settings → Password → Remove', () => {
  const deletes = () => calls('DELETE')
  async function openRemove(s: GetAccountPassword200 = { set: true, passkeys: 2, name: 'Ana' }) {
    const parent = sheet(s)
    await click(parent.host, 'Remove password')
    const removing = topSheet()
    const removeEntry = useUI.getState().sheets.at(-1)
    return { sheet: removing, closed: () => !useUI.getState().sheets.includes(removeEntry as never), ...parent }
  }

  it('asks for proof before anything is sent, then removes with the password as proof', async () => {
    net.answers['DELETE /api/account/password'] = { ok: true }
    const { sheet: s, closed, close, done } = await openRemove()
    expect(s.querySelector('h3')?.textContent).toBe('Remove your password?')
    expect(s.textContent).toContain('Only your passkeys sign in to this profile afterwards.')
    expect(s.textContent).toContain('First confirm that it is you.')
    expect(deletes()).toEqual([])
    await submit(s)
    expect(alertText(s)).toBe('Enter your password.')
    expect(deletes()).toEqual([])
    type(byPlaceholder(s, 'Current password'), 'correct horse battery')
    await click(s, 'Remove')
    expect(deletes()).toEqual([
      { path: '/api/account/password', method: 'DELETE', body: { current: 'correct horse battery' } },
    ])
    expect(closed()).toBe(true)
    expect(close).toHaveBeenCalled()
    expect(done).toHaveBeenCalled()
    expect(net.toast).toHaveBeenCalledWith('Password removed')
  })

  it('or with a passkey of the profile, whose assertion goes with the removal', async () => {
    net.answers['DELETE /api/account/password'] = { ok: true }
    const { sheet: s, closed } = await openRemove()
    expect(button(s, 'Confirm with a passkey')?.className).toMatch(/\bdanger\b/)
    await click(s, 'Confirm with a passkey')
    expect(net.passkeyAssertion).toHaveBeenCalledTimes(1)
    expect(deletes()).toEqual([
      { path: '/api/account/password', method: 'DELETE', body: { cid: 'c1', credential: { id: 'k1' } } },
    ])
    expect(closed()).toBe(true)
  })

  it('a wrong password, a refused passkey, the last way in or a pause stay on the sheet', async () => {
    const { sheet: s, closed, done } = await openRemove()
    net.answers['DELETE /api/account/password'] = fail(403, { code: 'current-wrong' })
    type(byPlaceholder(s, 'Current password'), 'not it')
    await submit(s)
    expect(alertText(s)).toBe('Your current password is not right.')
    net.answers['DELETE /api/account/password'] = fail(403, { code: 'passkey' })
    await click(s, 'Confirm with a passkey')
    expect(alertText(s)).toBe('Your passkey could not be confirmed.')
    net.answers['DELETE /api/account/password'] = fail(409, { code: 'last-way-in' })
    await click(s, 'Confirm with a passkey')
    expect(alertText(s)).toBe('This password is the only way into your profile, so it cannot be removed.')
    net.answers['DELETE /api/account/password'] = fail(429, { code: 'locked', retryAfter: 60 })
    await submit(s)
    expect(alertText(s)).toMatch(/^Too many attempts. Try again /)
    expect(closed()).toBe(false)
    expect(done).not.toHaveBeenCalled()
    expect(net.toast).not.toHaveBeenCalled()
  })

  it('a dismissed passkey prompt removes nothing and is no error; Cancel just closes', async () => {
    const { sheet: s, closed } = await openRemove()
    net.passkeyAssertion.mockRejectedValueOnce(named('NotAllowedError'))
    await click(s, 'Confirm with a passkey')
    expect(deletes()).toEqual([])
    expect(alertText(s)).toBeNull()
    await click(s, 'Cancel')
    expect(closed()).toBe(true)
    expect(deletes()).toEqual([])
  })

  it('a passkey prompt still open when the sheet goes removes nothing when it answers', async () => {
    let answer!: (p: Proof) => void
    let signal: AbortSignal | undefined
    net.passkeyAssertion.mockImplementationOnce(
      (opts) =>
        new Promise((resolve) => {
          signal = opts?.signal
          answer = resolve
        }),
    )
    const { sheet: s } = await openRemove()
    await click(s, 'Confirm with a passkey')
    unmountLast()
    expect(signal?.aborted).toBe(true)
    answer({ cid: 'c1', credential: { id: 'k1' } })
    await settle()
    expect(deletes()).toEqual([])
    expect(net.toast).not.toHaveBeenCalled()
  })

  it('without passkey support in this browser the password is the proof', async () => {
    net.webauthn = false
    const { sheet: s } = await openRemove()
    expect(button(s, 'Confirm with a passkey')).toBeUndefined()
    expect(button(s, 'Remove')?.className).toMatch(/\bdanger\b/)
    expect(byPlaceholder(s, 'Current password')).not.toBeNull()
  })

  it('only offered while a passkey remains', () => {
    expect(button(sheet({ set: true, passkeys: 0, name: 'Ana' }).host, 'Remove password')).toBeUndefined()
  })
})

/* Settings → Sign-in e-mail: the address first, checked here, then the owner's proof, which carries
   the save. Removing takes the same proof. Nothing is sent before the proof. */
describe('Settings → Sign-in e-mail', () => {
  const posts = () => net.calls.filter((c) => c.path === '/api/account/email')
  function open(s: GetAccountPassword200 = { set: true, passkeys: 1, name: 'Ana', email: null }) {
    const close = vi.fn()
    const done = vi.fn()
    const scope = accountScope()
    return { host: mount(() => <EmailSheet scope={scope} status={s} close={close} done={done} />), close, done }
  }

  it('checks the address before asking for proof, then saves it with the password as proof', async () => {
    net.answers['POST /api/account/email'] = { ok: true, email: 'ana@example.com' }
    const { host, close, done } = open()
    const input = byPlaceholder(host, 'E-mail address')
    expect(input?.type).toBe('email')
    expect(input?.getAttribute('autocomplete')).toBe('email')
    expect(host.textContent).toContain('We never send anything to it')
    type(input, 'not an address')
    await submit(host)
    expect(alertText(host)).toBe('That is not an e-mail address.')
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    type(byPlaceholder(host, 'E-mail address'), ' ana@example.com ')
    await submit(host)
    expect(host.textContent).toContain('ana@example.com')
    expect(host.textContent).toContain('First confirm that it is you.')
    expect(posts()).toEqual([])
    type(byPlaceholder(host, 'Current password'), 'correct horse battery')
    await click(host, 'Save')
    expect(posts()).toEqual([
      {
        path: '/api/account/email',
        method: 'POST',
        body: { email: 'ana@example.com', current: 'correct horse battery' },
      },
    ])
    expect(close).toHaveBeenCalled()
    expect(done).toHaveBeenCalled()
    expect(net.toast).toHaveBeenCalledWith('E-mail saved')
  })

  it('or with a passkey; an address another profile uses is said on the proof step', async () => {
    net.answers['POST /api/account/email'] = fail(409, { code: 'email-taken' })
    const { host, close } = open({ set: false, passkeys: 1, name: 'Ana', email: null })
    type(byPlaceholder(host, 'E-mail address'), 'ana@example.com')
    await submit(host)
    expect(byPlaceholder(host, 'Current password')).toBeNull()
    await click(host, 'Confirm with a passkey')
    expect(net.passkeyAssertion).toHaveBeenCalledTimes(1)
    expect(posts()).toEqual([
      {
        path: '/api/account/email',
        method: 'POST',
        body: { email: 'ana@example.com', cid: 'c1', credential: { id: 'k1' } },
      },
    ])
    expect(alertText(host)).toBe('Another profile already uses this e-mail address.')
    expect(close).not.toHaveBeenCalled()
    await click(host, 'Back')
    expect(byPlaceholder(host, 'E-mail address')?.value).toBe('ana@example.com')
  })

  it('changing to the address it already has is caught here, folded the way the server folds it', async () => {
    const { host } = open({ set: true, passkeys: 1, name: 'Ana', email: 'ana@example.com' })
    expect(host.querySelector('h3')?.textContent).toBe('Change sign-in e-mail')
    expect(byPlaceholder(host, 'E-mail address')?.value).toBe('ana@example.com')
    type(byPlaceholder(host, 'E-mail address'), 'ANA@example.com')
    await submit(host)
    expect(alertText(host)).toBe('That is already your sign-in e-mail.')
    type(byPlaceholder(host, 'E-mail address'), 'Ａna@example.com') // a full-width "A"
    await submit(host)
    expect(alertText(host)).toBe('That is already your sign-in e-mail.')
    expect(posts()).toEqual([])
  })

  it('looks at an address the way the server does', () => {
    const cases = [
      'ana@example.com',
      ' Ana@Example.COM ',
      'Ａna@example.com',
      'a.b+c@sub.example.co',
      'ana@example.c',
      'ana@example',
      'ana@@example.com',
      'a b@example.com',
      'ana@.example.com',
      'ana@-example.com',
      'ana@example..com',
      'a..b@example.com',
      '"ana"@example.com',
      'ana@exa,mple.com',
      'ana@example.c0m',
      'x'.repeat(65) + '@example.com',
      'a@' + 'b'.repeat(250) + '.com',
      'ana@exämple.de',
      'ana@example.com.',
      '',
      '@example.com',
      'ana@',
    ]
    for (const c of cases) expect(looksLikeEmail(c), JSON.stringify(c)).toBe(normalizeEmail(c) !== null)
  })

  it('removing asks for the same proof, then removes', async () => {
    net.answers['DELETE /api/account/email'] = { ok: true, email: null }
    const { host, close, done } = open({ set: true, passkeys: 1, name: 'Ana', email: 'ana@example.com' })
    await click(host, 'Remove e-mail')
    const s = topSheet()
    expect(s.querySelector('h3')?.textContent).toBe('Remove your sign-in e-mail?')
    expect(s.textContent).toContain('Afterwards you sign in with your profile name only.')
    expect(posts()).toEqual([])
    type(byPlaceholder(s, 'Current password'), 'correct horse battery')
    await click(s, 'Remove')
    expect(posts()).toEqual([
      { path: '/api/account/email', method: 'DELETE', body: { current: 'correct horse battery' } },
    ])
    expect(useUI.getState().sheets).toEqual([])
    expect(close).toHaveBeenCalled()
    expect(done).toHaveBeenCalled()
    expect(net.toast).toHaveBeenCalledWith('E-mail removed')
  })

  it('no remove button while there is no address', () => {
    expect(button(open().host, 'Remove e-mail')).toBeUndefined()
  })
})
