// What password sign-in (#118) decides, framework-free: the server's rules as this screen checks them
// first, its answers in words, and what happens once a password signs someone in or makes a profile.
// The React side (PasswordAuth.tsx, Settings) and the Solid sign-in sheets (password/*.solid.tsx,
// migration-plan.md, A5) both read it. The rules themselves are the server's (api/password.js).
import type { StoreUser } from '../../store/useStore.ts'
import { useStore, hasData } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { askAddDeviceData } from '../sheets/solid-sheets-lazy.ts'

// The server's floor (api/password.js MIN_LENGTH), checked here first so the common mistake is
// answered without a round trip. The server still decides.
export const MIN_PASSWORD = 10
// An address the way the server stores and compares it (nameKey in api/password.js): NFKC,
// trimmed, lower-cased.
export const foldEmail = (s: string | null | undefined) =>
  String(s || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
// The server's own check (normalizeEmail and EMAIL_RE in api/password.js), so what passes here is
// what the server takes; a test holds the two together. The server still decides.
const EMAIL_RE =
  /^[^\s@<>()[\]\\,;:"]{1,64}@(?=.{1,253}$)[^\s@<>()[\]\\,;:"._-][^\s@<>()[\]\\,;:"]*\.[^\s@<>()[\]\\,;:".]{2,}$/u
export const looksLikeEmail = (s: string | null | undefined) => {
  const e = foldEmail(s)
  return !!e && Array.from(e).length <= 254 && EMAIL_RE.test(e) && !e.includes('..')
}

export const toast = (m: string) => useUI.getState().toast(m)
export const length = (s: string) => Array.from(String(s || '')).length

// "in 5 minutes" in the UI language, for how long a pause (429, Retry-After) still lasts.
function fmtIn(sec: number) {
  const [n, unit]: [number, Intl.RelativeTimeFormatUnit] =
    sec < 60
      ? [Math.max(1, Math.round(sec)), 'second']
      : sec < 3600
        ? [Math.ceil(sec / 60), 'minute']
        : [Math.ceil(sec / 3600), 'hour']
  try {
    return new Intl.RelativeTimeFormat('en-GB', { numeric: 'always' }).format(n, unit)
  } catch {
    return n + ' ' + unit
  }
}

// The server's answer in the UI language. Every password route sends a stable `code` beside its
// English message (api/openapi.yaml, Error.code); an answer without one is shown as it came.
export function passwordError(e: unknown) {
  const info = errorInfo(e)
  const code = info.data?.code
  if (info.status === 429 || code === 'locked')
    return `Too many attempts. Try again ${fmtIn(info.data?.retryAfter || 60)}.`
  switch (code) {
    case 'bad-credentials':
      return 'Wrong name, e-mail or password.'
    case 'too-short':
      return `Use at least ${MIN_PASSWORD} characters.`
    case 'too-long':
      return 'That password is too long.'
    case 'too-common':
      return 'That password is too easy to guess. Try a longer one, or a few random words strung together.'
    case 'name-taken':
      return 'Another profile already signs in with this name.'
    case 'email-invalid':
      return 'That is not an e-mail address.'
    case 'email-taken':
      return 'Another profile already uses this e-mail address.'
    case 'invite':
      return 'That invite code is not valid.'
    case 'current-required':
    case 'current-wrong':
      return 'Your current password is not right.'
    case 'passkey':
    case 'passkey-required':
      return 'Your passkey could not be confirmed.'
    case 'reauth-required':
      return 'Sign in with your provider again first, then try once more.'
    case 'last-way-in':
      return 'This password is the only way into your profile, so it cannot be removed.'
    case 'reset-invalid':
      return 'That reset code is wrong or has expired. Ask your admin for a new one.'
    case 'disabled':
      return 'This account has been disabled.'
    case 'busy':
      return 'The server is busy. Try again in a moment.'
  }
  return info.message || 'Sign-in failed'
}

// A passkey prompt the person closed is their answer, not an error worth a line in red.
export const dismissed = (e: unknown) => {
  const { name } = errorInfo(e)
  return name === 'NotAllowedError' || name === 'AbortError'
}

// Signed in: the same steps as a passkey sign-in (Login) — and the same account coming back
// merges what this device kept for it (adoptProfile).
export async function signedIn(u: StoreUser, close: () => void) {
  const st = useStore.getState()
  st.setUser(u, { adopt: true })
  close()
  await st.adoptProfile(askAddDeviceData)
  toast(`Welcome back, ${u.name}`)
}

// A new profile: what this device already holds moves into it, otherwise it starts from the server.
export async function registered(u: StoreUser, close: () => void) {
  const st = useStore.getState()
  st.setUser(u)
  close()
  if (hasData(useStore.getState().S)) {
    await st.pushState()
    toast('Profile created, and this device’s data moved into it')
  } else {
    await st.pullState()
    toast(`Welcome, ${u.name}`)
  }
}

/** What is wrong with the sign-in (or reset) form before anything is sent, or null. */
export function signInProblem(f: {
  reset: boolean
  name: string
  pw: string
  code: string
  next: string
  again: string
}) {
  return !f.name.trim()
    ? 'Enter your name or e-mail.'
    : !f.reset && !f.pw
      ? 'Enter your password.'
      : f.reset && !f.code.trim()
        ? 'Enter the reset code.'
        : f.reset && length(f.next) < MIN_PASSWORD
          ? `Use at least ${MIN_PASSWORD} characters.`
          : // A typo here is only found at the next sign-in, and fixing it takes another code.
            f.reset && f.next !== f.again
            ? 'The two passwords are not the same.'
            : null
}

/** What is wrong with the create-a-profile form before anything is sent, or null. */
export function registerProblem(f: {
  name: string
  email: string
  inviteOnly: boolean
  code: string
  pw: string
  again: string
}) {
  const mail = f.email.trim()
  return !f.name.trim()
    ? 'Enter a name'
    : mail && !looksLikeEmail(mail)
      ? 'That is not an e-mail address.'
      : f.inviteOnly && !f.code.trim()
        ? 'An invite code is required'
        : length(f.pw) < MIN_PASSWORD
          ? `Use at least ${MIN_PASSWORD} characters.`
          : f.pw !== f.again
            ? 'The two passwords are not the same.'
            : null
}
