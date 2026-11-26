/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid password forms (#118; were in PasswordAuth.test.tsx, migration-plan.md, A5): the sign-in
// sheet and its reset-code half, and creating a profile with a password. The API is a stand-in; what
// each form sends, and what it says back in the UI language, is the point.
import { requiredTestValue } from '../../test-required.ts'
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../../test-mount.ts'
import { PasswordSignInSheet } from './PasswordSignInSheet.solid.tsx'
import { PasswordRegisterForm } from './PasswordRegisterForm.solid.tsx'

const mocks = vi.hoisted(() => {
  const state = {
    webauthn: true,
    hasData: false,
    toast: vi.fn(),
    setUser: vi.fn<(user: unknown, opts?: unknown) => void>(),
    adoptProfile: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({})),
    pushState: vi.fn(async () => {}),
    pullState: vi.fn(async () => {}),
    passwordLogin: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
    passwordRegister: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
    passwordResetRedeem: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
    snapshot: () => ({
      S: {} as import('../../lib/domain-types.ts').AppState,
      config: { password_login: true },
      setUser: state.setUser,
      adoptProfile: state.adoptProfile,
      pushState: state.pushState,
      pullState: state.pullState,
    }),
  }
  return state
})
vi.mock('../../store/useStore.ts', () => {
  const useStore = Object.assign(() => mocks.snapshot(), {
    getState: mocks.snapshot,
    select:
      <T,>(selector: (state: ReturnType<typeof mocks.snapshot>) => T) =>
      () =>
        selector(mocks.snapshot()),
  })
  return { useStore, hasData: () => mocks.hasData }
})
vi.mock('../../store/useUI.ts', () => {
  const snap = () => ({ toast: (m: string) => mocks.toast(m), openSheet: () => ({}) })
  const useUI = Object.assign(() => snap(), { getState: snap })
  return { useUI }
})
vi.mock('../../lib/api.ts', () => ({
  webauthnOK: () => mocks.webauthn,
  passwordLogin: (...a: unknown[]) => mocks.passwordLogin(...a),
  passwordRegister: (...a: unknown[]) => mocks.passwordRegister(...a),
  passwordResetRedeem: (...a: unknown[]) => mocks.passwordResetRedeem(...a),
}))

const fail = (status: string | number, data: { error?: string; code?: string; retryAfter?: number }) =>
  Object.assign(new Error(data?.error || 'HTTP ' + status), { status, data })

const mounted: { root: TestRoot; host: HTMLDivElement }[] = []
function mount(el: Renderable) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push({ root, host })
  interact(() => root.render(el))
  return host
}
const settle = () => interact(() => new Promise((r) => setTimeout(r, 0)))
function type(el: HTMLElement | null, value: string) {
  interact(() => {
    const input = requiredTestValue(el) as HTMLInputElement
    // oxlint-disable-next-line typescript/unbound-method -- called with its receiver right here.
    requiredTestValue(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set).call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const byPlaceholder = (host: HTMLDivElement, p: string) =>
  host.querySelector<HTMLInputElement>(`input[placeholder="${p}"]`)
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const submit = async (host: ParentNode) => {
  interact(() => {
    $<HTMLFormElement>(host, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await settle()
}
const alertText = (host: HTMLDivElement) => host.querySelector<HTMLElement>('[role="alert"]')?.textContent || null

beforeEach(() => {
  mocks.webauthn = true
  mocks.hasData = false
  for (const f of [
    mocks.toast,
    mocks.setUser,
    mocks.adoptProfile,
    mocks.pushState,
    mocks.pullState,
    mocks.passwordLogin,
    mocks.passwordRegister,
    mocks.passwordResetRedeem,
  ])
    f.mockClear()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

describe('PasswordSignInSheet', () => {
  it('signs in with the name and password, then carries on like a passkey sign-in', async () => {
    mocks.passwordLogin.mockResolvedValue({ id: 'u1', name: 'Ana' })
    const close = vi.fn()
    const host = mount(() => <PasswordSignInSheet close={close} />)
    const name = byPlaceholder(host, 'Name or e-mail')
    const pw = byPlaceholder(host, 'Password')
    // What password managers look for.
    expect(requiredTestValue(name).getAttribute('autocomplete')).toBe('username')
    expect(requiredTestValue(pw).getAttribute('autocomplete')).toBe('current-password')
    expect(requiredTestValue(pw).type).toBe('password')
    type(name, '  Ana ')
    type(pw, 'correct horse battery')
    await submit(host)
    expect(mocks.passwordLogin).toHaveBeenCalledWith('Ana', 'correct horse battery')
    expect(mocks.setUser).toHaveBeenCalledWith({ id: 'u1', name: 'Ana' }, { adopt: true }) // nothing syncs until the question is answered
    expect(close).toHaveBeenCalled()
    expect(mocks.adoptProfile).toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('Welcome back, Ana')
  })

  it('a wrong password stays on the sheet and says so, without signing anyone in', async () => {
    mocks.passwordLogin.mockRejectedValue(fail(401, { error: 'wrong name or password', code: 'bad-credentials' }))
    const close = vi.fn()
    const host = mount(() => <PasswordSignInSheet close={close} />)
    type(byPlaceholder(host, 'Name or e-mail'), 'Ana')
    type(byPlaceholder(host, 'Password'), 'nope nope nope')
    await submit(host)
    expect(alertText(host)).toBe('Wrong name, e-mail or password.')
    expect(mocks.setUser).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })

  it('redeems a reset code with a new password; a too-short or mistyped one is caught before any request', async () => {
    mocks.passwordResetRedeem.mockResolvedValue({ id: 'u1', name: 'Ana' })
    const host = mount(() => <PasswordSignInSheet close={() => {}} />)
    interact(() => requiredTestValue(button(host, 'Have a reset code from your admin?')).click())
    expect($(host, 'h3').textContent).toBe('Reset your password')
    type(byPlaceholder(host, 'Name or e-mail'), 'Ana')
    type(byPlaceholder(host, 'Reset code'), 'k7wq-2mzp-4hxa')
    type(byPlaceholder(host, 'New password'), 'short')
    await submit(host)
    expect(alertText(host)).toBe('Use at least 10 characters.')
    expect(mocks.passwordResetRedeem).not.toHaveBeenCalled()
    // A typo would only show at the next sign-in, and cost another code from the admin.
    const again = byPlaceholder(host, 'Repeat the password')
    expect(requiredTestValue(again).getAttribute('autocomplete')).toBe('new-password')
    type(byPlaceholder(host, 'New password'), 'a brand new passphrase')
    type(again, 'a brand new passphrse')
    await submit(host)
    expect(alertText(host)).toBe('The two passwords are not the same.')
    expect(mocks.passwordResetRedeem).not.toHaveBeenCalled()
    type(again, 'a brand new passphrase')
    await submit(host)
    expect(mocks.passwordResetRedeem).toHaveBeenCalledWith('Ana', 'K7WQ-2MZP-4HXA', 'a brand new passphrase')
    expect(mocks.setUser).toHaveBeenCalled()
  })

  it('the one field takes an e-mail as well as a name, long enough for either, and sends it as typed', async () => {
    mocks.passwordLogin.mockResolvedValue({ id: 'u1', name: 'Ana' })
    const host = mount(() => <PasswordSignInSheet close={() => {}} />)
    expect(host.textContent).toContain('Use your profile name (or the e-mail you added to it) and your password.')
    const field = byPlaceholder(host, 'Name or e-mail')
    // Not type="email": that would refuse a plain name.
    expect(requiredTestValue(field).type).toBe('text')
    expect(requiredTestValue(field).getAttribute('autocomplete')).toBe('username')
    expect(+requiredTestValue(requiredTestValue(field).getAttribute('maxlength'))).toBe(254)
    await submit(host)
    expect(alertText(host)).toBe('Enter your name or e-mail.')
    expect(mocks.passwordLogin).not.toHaveBeenCalled()
    type(field, ' Ana@Example.com ')
    type(byPlaceholder(host, 'Password'), 'correct horse battery')
    await submit(host)
    expect(mocks.passwordLogin).toHaveBeenCalledWith('Ana@Example.com', 'correct horse battery')
    expect(mocks.setUser).toHaveBeenCalledWith({ id: 'u1', name: 'Ana' }, { adopt: true })
  })

  it('a reset code is redeemed with the e-mail too', async () => {
    mocks.passwordResetRedeem.mockResolvedValue({ id: 'u1', name: 'Ana' })
    const host = mount(() => <PasswordSignInSheet close={() => {}} />)
    interact(() => requiredTestValue(button(host, 'Have a reset code from your admin?')).click())
    type(byPlaceholder(host, 'Name or e-mail'), 'ana@example.com')
    type(byPlaceholder(host, 'Reset code'), 'K7WQ-2MZP-4HXA')
    type(byPlaceholder(host, 'New password'), 'a brand new passphrase')
    type(byPlaceholder(host, 'Repeat the password'), 'a brand new passphrase')
    await submit(host)
    expect(mocks.passwordResetRedeem).toHaveBeenCalledWith(
      'ana@example.com',
      'K7WQ-2MZP-4HXA',
      'a brand new passphrase',
    )
  })

  it('offers the passkey only when the caller hands one over and this browser can make one', () => {
    const onPasskey = vi.fn()
    const host = mount(() => <PasswordSignInSheet close={() => {}} onPasskey={onPasskey} />)
    interact(() => requiredTestValue(button(host, 'Sign in with passkey')).click())
    expect(onPasskey).toHaveBeenCalled()
    mocks.webauthn = false
    expect(
      button(
        mount(() => <PasswordSignInSheet close={() => {}} onPasskey={onPasskey} />),
        'Sign in with passkey',
      ),
    ).toBeUndefined()
    mocks.webauthn = true
    expect(
      button(
        mount(() => <PasswordSignInSheet close={() => {}} />),
        'Sign in with passkey',
      ),
    ).toBeUndefined()
  })
})

describe('PasswordRegisterForm', () => {
  function Harness(props: { inviteOnly?: boolean }) {
    const [name, setName] = createSignal('')
    const [code, setCode] = createSignal('')
    return (
      <PasswordRegisterForm
        close={() => {}}
        inviteOnly={!!props.inviteOnly}
        name={name()}
        setName={setName}
        code={code()}
        setCode={setCode}
      />
    )
  }
  it('checks the invite and the repeated password here, then creates the profile', async () => {
    mocks.passwordRegister.mockResolvedValue({ id: 'u9', name: 'Cleo' })
    const host = mount(() => <Harness inviteOnly />)
    type(byPlaceholder(host, 'Your name'), 'Cleo')
    type(byPlaceholder(host, 'Password'), 'correct horse battery')
    type(byPlaceholder(host, 'Repeat the password'), 'correct horse battery')
    await submit(host)
    expect(alertText(host)).toBe('An invite code is required')
    type(byPlaceholder(host, 'Invite code'), 'abc123')
    type(byPlaceholder(host, 'Repeat the password'), 'correct horse batterY')
    await submit(host)
    expect(alertText(host)).toBe('The two passwords are not the same.')
    expect(mocks.passwordRegister).not.toHaveBeenCalled()
    type(byPlaceholder(host, 'Repeat the password'), 'correct horse battery')
    await submit(host)
    expect(mocks.passwordRegister).toHaveBeenCalledWith('Cleo', 'correct horse battery', 'ABC123', '')
    expect(mocks.setUser).toHaveBeenCalledWith({ id: 'u9', name: 'Cleo' })
    expect(mocks.pullState).toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('Welcome, Cleo')
  })

  it('takes an optional e-mail, checks its shape here, and says when another profile has it', async () => {
    mocks.passwordRegister.mockResolvedValue({ id: 'u9', name: 'Cleo' })
    const host = mount(() => <Harness />)
    const mail = byPlaceholder(host, 'E-mail (optional)')
    expect(requiredTestValue(mail).type).toBe('email')
    expect(requiredTestValue(mail).getAttribute('autocomplete')).toBe('email')
    expect(host.textContent).toContain('Lets you sign in with it instead of your name. Nothing is ever sent to it.')
    type(byPlaceholder(host, 'Your name'), 'Cleo')
    type(mail, 'cleo at example')
    type(byPlaceholder(host, 'Password'), 'correct horse battery')
    type(byPlaceholder(host, 'Repeat the password'), 'correct horse battery')
    await submit(host)
    expect(alertText(host)).toBe('That is not an e-mail address.')
    expect(mocks.passwordRegister).not.toHaveBeenCalled()
    mocks.passwordRegister.mockRejectedValueOnce(fail(409, { code: 'email-taken' }))
    type(mail, ' cleo@example.com ')
    await submit(host)
    expect(mocks.passwordRegister).toHaveBeenLastCalledWith('Cleo', 'correct horse battery', '', 'cleo@example.com')
    expect(alertText(host)).toBe('Another profile already uses this e-mail address.')
    await submit(host)
    expect(mocks.setUser).toHaveBeenCalledWith({ id: 'u9', name: 'Cleo' })
  })

  it('a name already taken by a password profile is said in words', async () => {
    mocks.passwordRegister.mockRejectedValue(fail(409, { code: 'name-taken' }))
    const host = mount(() => <Harness />)
    type(byPlaceholder(host, 'Your name'), 'Ana')
    type(byPlaceholder(host, 'Password'), 'correct horse battery')
    type(byPlaceholder(host, 'Repeat the password'), 'correct horse battery')
    await submit(host)
    expect(alertText(host)).toBe('Another profile already signs in with this name.')
  })
})
