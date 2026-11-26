// Name-and-password sign-in next to passkeys (#118), on an instance that offers it
// (GET /api/config → `password_login`), the React half: the Settings row that sets, changes or
// removes one — and the "confirm it is you" step (ProveOwner) that Settings asks for before a way
// in is added or removed, where the password is one of the two answers — and the optional sign-in
// e-mail a profile may type there instead of its name (EmailRow). Signing in, redeeming a reset
// code and creating a profile with a password are Solid sheets (password/). Passkeys stay the
// default wherever this appears; the rules themselves are the server's (api/password.js and the
// password block in api/server.js), this only words them.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { GetAccountPassword200 } from '../generated/models/index.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { api, webauthnOK, passkeyAssertion } from '../lib/api.ts'
import { errorInfo } from '../lib/error-info.ts'
import { Row, Button } from './ui.tsx'
import { oidcOn, oidcLabel, startWebSignIn } from '../lib/oidc.ts'
import {
  MIN_PASSWORD,
  foldEmail,
  looksLikeEmail,
  toast,
  length,
  dismissed,
  passwordError,
} from './password/password-core.ts'

// The shared rules and words live in password/password-core.ts; the sign-in and sign-up sheets are
// Solid (password/*.solid.tsx, migration-plan.md, A5), opened lazily under their old names.
export { passwordOn } from '../lib/password-on.ts'
export { passwordError, looksLikeEmail }
export { openPasswordSignIn, openPasswordRegister } from './password/password-sheets-lazy.ts'

const ui = () => useUI.getState()
const errStyle = { color: 'var(--red)', marginTop: 10 }
const field = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }

/** What a proved change sends besides its own fields: the passkey, the current password or a fresh provider sign-in. */
export type OwnerProofBody = { cid?: string; credential?: unknown; current?: string; provider?: true }

/* "Confirm it is you" — what the server asks before anything that adds or takes away a way in
   (proveOwner in api/server.js): a passkey this profile already has, or its current password
   where that counts. `passkey`: the profile has one. `password`: its password counts as proof —
   set, and the instance takes passwords (GET /api/account/passkeys → `password`). Hands the body
   the server takes to `onProof` — for a removal, the removal itself — and shows the refusal,
   worded by `explain`, when that throws. For a removal this step is the confirmation too, so
   `danger` colours it and `submitText` names the action on the password's button.

   A proof is made on the tap, for the one request it goes with, and never kept. A passkey prompt
   still open when the sheet closes is called off, and whatever a prompt answers after that is
   dropped: someone who backed out of removing a passkey must not have it removed by a prompt
   they no longer see. */
interface ProveOwnerProps {
  /** The profile has a passkey. */
  passkey?: boolean
  /** Its password counts as proof. */
  password?: boolean
  onProof: (proof: OwnerProofBody) => unknown
  explain?: (e: unknown) => string
  danger?: boolean
  submitText?: string
}
export function ProveOwner({
  passkey,
  password,
  onProof,
  explain = passwordError,
  danger = false,
  submitText,
}: ProveOwnerProps) {
  const name = useStore((s) => s.user?.name) || ''
  // A profile linked to the server's identity provider can answer with a fresh sign-in there
  // (api/oidc/routes.ts providerProof).
  const config = useStore((s) => s.config)
  const linked = useStore((s) => !!s.user?.oidc)
  const withProvider = linked && oidcOn(config)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const live = useRef(true)
  const prompt = useRef<AbortController | null>(null) // the AbortController of a passkey prompt still open
  useEffect(() => {
    // Set here, not only initially: StrictMode unmounts and mounts again, and the first cleanup
    // must not leave the sheet thinking it is gone.
    live.current = true
    return () => {
      live.current = false
      prompt.current?.abort()
    }
  }, [])
  const run = async (proof: (signal: AbortSignal) => Promise<OwnerProofBody>) => {
    if (busy) return
    setBusy(true)
    setErr(null)
    const ctl = new AbortController()
    prompt.current = ctl
    try {
      const body = await proof(ctl.signal)
      if (!live.current) return
      await onProof(body)
    } catch (e) {
      // Not signed in there recently enough: off to the provider, and back to Settings to try again.
      if (errorInfo(e).data?.code === 'reauth-required' && withProvider) {
        startWebSignIn('reauth')
        return
      }
      if (live.current && !dismissed(e)) setErr(explain(e))
    } finally {
      if (prompt.current === ctl) prompt.current = null
      if (live.current) setBusy(false)
    }
  }
  const withPasskey = !!passkey && webauthnOK()
  const withPassword = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    if (!pw) {
      setErr('Enter your password.')
      return
    }
    void run(async () => ({ current: pw }))
  }
  // A removal's buttons are red whichever proof carries it: each of them removes.
  const main = danger ? 'danger' : 'primary'
  return (
    <>
      {withProvider && (
        <>
          <Button
            variant={main}
            icon="shield"
            disabled={busy}
            onClick={() => run(async () => ({ provider: true as const }))}
          >
            {`Confirm with ${oidcLabel(config)}`}
          </Button>
          {(withPasskey || password) && <div style={{ height: 10 }} />}
        </>
      )}
      {withPasskey && (
        <Button
          variant={withProvider ? undefined : main}
          icon="fingerprint"
          disabled={busy}
          onClick={() => run((signal) => passkeyAssertion({ signal }))}
        >
          Confirm with a passkey
        </Button>
      )}
      {password && (
        <form onSubmit={withPassword} noValidate>
          {withPasskey && (
            <div className="dim small" style={{ margin: '14px 0 8px', textAlign: 'center' }}>
              or with your password
            </div>
          )}
          {/* Tells a password manager which account the password belongs to. */}
          <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />
          <input
            className="input"
            type="password"
            name="current-password"
            autoComplete="current-password"
            placeholder="Current password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <div style={{ height: 10 }} />
          <Button type="submit" variant={withPasskey && !danger ? 'plain' : main} disabled={busy}>
            {submitText || 'Continue'}
          </Button>
        </form>
      )}
      {/* A profile with no passkey whose password no longer counts — the instance switched
        passwords off — has nothing left to answer with (docs/SELF_HOSTING.md). */}
      {!withPasskey && !password && !withProvider && (
        <div className="dim small">
          {passkey
            ? 'This browser cannot confirm with your passkey. Do this on a device that holds one.'
            : 'This profile has no passkey, and this server does not take passwords, so nothing here can confirm that it is you. Ask your admin.'}
        </div>
      )}
      {err && (
        <div className="small" role="alert" style={errStyle}>
          {err}
        </div>
      )}
    </>
  )
}

/* Settings' account rows read the server as the screen opens. One that found the server down
   has nothing to show, and stayed missing until Settings was left and opened again, while the
   block above it already said "All synced". It asks again whenever the store hears from the
   server — a push or pull that landed, a check that found both sides in step — until it gets
   an answer. A refusal (a server from before the route, a 403) is an answer: asking again
   would only get the same one. */
export const notReached = (e: unknown) => {
  const { status } = errorInfo(e)
  return status == null || status >= 500
}
export function useAgainOnceReached(unreached: boolean, load: () => unknown) {
  const reachedAt = useStore((s) => s.sync?.lastSynced)
  useEffect(() => {
    if (unreached) load()
  }, [reachedAt])
}

/* ------------------------------------------------------------------- Settings -------------
   Settings → Account → Password, for a signed-in browser. A first password needs a passkey
   ceremony right now (a session on its own could be a copied cookie); a change needs the
   current password, or the passkey when it was forgotten. Saving signs every other device out,
   which the sheet says before anyone taps. */
// `version` changes when the profile's passkeys do (Settings, components/Passkeys.jsx): whether the
// password may be removed depends on them, so the row asks again.
export function PasswordRow({ version = 0 }: { version?: number }) {
  const [st, setSt] = useState<GetAccountPassword200 | null>(null) // GET /api/account/password
  const [unreached, setUnreached] = useState(false)
  const load = () =>
    api<GetAccountPassword200>('/api/account/password')
      .then((r) => {
        setSt(r)
        setUnreached(false)
      })
      .catch((e) => setUnreached(notReached(e)))
  useEffect(() => {
    void load()
  }, [version])
  useAgainOnceReached(unreached, load)
  if (!st) return null
  // Nothing here could set a first password without a passkey ceremony.
  if (!st.set && (!webauthnOK() || !st.passkeys)) return null
  const blocked = !st.set && st.nameTaken
  const subtitle = blocked
    ? 'Another profile already signs in with this name.'
    : st.set
      ? `Set · sign in as “${st.name}”`
      : 'Not set. Handy for signing in where passkeys don’t work.'
  return (
    <>
      <Row
        icon="key"
        iconTint="var(--orange)"
        title="Password"
        subtitle={subtitle}
        accessory={blocked ? 'none' : 'chevron'}
        onClick={
          blocked ? undefined : () => ui().openSheet((close) => <PasswordSheet status={st} close={close} done={load} />)
        }
      />
      {/* The server only signs in by an address that belongs to a profile with a password, so
        without one the row is left out; one already saved stays reachable to change or remove. */}
      {(st.set || st.email) && <EmailRow status={st} done={load} />}
    </>
  )
}

/** A sheet about the profile's password or e-mail: GET /api/account/password, closing, and what runs after a save. */
interface AccountStatusSheetProps {
  status: GetAccountPassword200
  close: () => void
  done: () => void
}
export function PasswordSheet({ status, close, done }: AccountStatusSheetProps) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const save = async (withPasskey: boolean) => {
    if (busy) return
    const bad =
      !withPasskey && !current
        ? 'Enter your password.'
        : length(next) < MIN_PASSWORD
          ? `Use at least ${MIN_PASSWORD} characters.`
          : next !== again
            ? 'The two passwords are not the same.'
            : null
    if (bad) {
      setErr(bad)
      return
    }
    setBusy(true)
    setErr(null)
    try {
      const proof = withPasskey ? await passkeyAssertion() : { current }
      await api('/api/account/password', { method: 'POST', body: JSON.stringify({ next, ...proof }) })
      close()
      done()
      toast('Password saved. You’re now signed out everywhere else.')
    } catch (e) {
      if (!dismissed(e)) setErr(passwordError(e))
    } finally {
      setBusy(false)
    }
  }
  const remove = () =>
    ui().openSheet((c) => (
      <RemovePasswordSheet
        status={status}
        close={c}
        done={() => {
          close()
          done()
        }}
      />
    ))
  return (
    <>
      <h3>{status.set ? 'Change password' : 'Set a password'}</h3>
      <div className="muted small" style={{ marginBottom: 14 }}>
        {`Sign in as “${status.name}” with it on devices where passkeys do not work. Saving signs you out everywhere else.`}
      </div>
      <form
        onSubmit={(ev) => {
          ev.preventDefault()
          void save(!status.set)
        }}
        noValidate
      >
        {/* Tells a password manager which account the new password belongs to. */}
        <input type="text" name="username" autoComplete="username" value={status.name} readOnly hidden />
        {status.set && (
          <>
            <input
              className="input"
              type="password"
              name="current-password"
              autoComplete="current-password"
              placeholder="Current password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
            <div style={{ height: 10 }} />
          </>
        )}
        <input
          className="input"
          type="password"
          name="new-password"
          autoComplete="new-password"
          placeholder="New password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        <div style={{ height: 10 }} />
        <input
          className="input"
          type="password"
          name="new-password-again"
          autoComplete="new-password"
          placeholder="Repeat the password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
        />
        <div className="dim small" style={{ marginTop: 6 }}>
          {`At least ${MIN_PASSWORD} characters. A few unrelated words make a good one.`}
        </div>
        {err && (
          <div className="small" role="alert" style={errStyle}>
            {err}
          </div>
        )}
        <div style={{ height: 12 }} />
        <Button type="submit" variant="primary" disabled={busy}>
          {status.set ? 'Save' : 'Confirm with passkey & save'}
        </Button>
      </form>
      {status.set && (status.passkeys ?? 0) > 0 && webauthnOK() && (
        <>
          <div style={{ height: 8 }} />
          <Button type="button" variant="ghost" className="dim" disabled={busy} onClick={() => save(true)}>
            Forgot it? Confirm with your passkey instead
          </Button>
        </>
      )}
      {status.set && (status.passkeys ?? 0) > 0 && (
        <>
          <div style={{ height: 8 }} />
          <button type="button" className="btn danger" disabled={busy} onClick={remove}>
            Remove password
          </button>
        </>
      )}
    </>
  )
}

/* Removing the password asks for the proof setting one does (proveOwner in api/server.js): a
   copied session must not take away the owner's way in where passkeys do not work. The proof is
   the confirmation, so it is asked on the sheet that says what removing means — the password
   itself, or a passkey of this profile. Only offered while a passkey remains (the last way in
   stays), and the password counts here: this row exists only while the instance takes them. */
function RemovePasswordSheet({ status, close, done }: AccountStatusSheetProps) {
  const remove = async (proof: OwnerProofBody) => {
    await api('/api/account/password', { method: 'DELETE', body: JSON.stringify(proof) })
    close()
    done()
    toast('Password removed')
  }
  return (
    <>
      <h3>Remove your password?</h3>
      <div className="muted small" style={{ marginBottom: 6 }}>
        Only your passkeys sign in to this profile afterwards.
      </div>
      <div className="dim small" style={{ marginBottom: 14 }}>
        First confirm that it is you.
      </div>
      <ProveOwner passkey={(status.passkeys ?? 0) > 0} password danger submitText="Remove" onProof={remove} />
      <div style={{ height: 8 }} />
      <Button type="button" variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}

/* Settings → Account → Sign-in e-mail, right under the password (and shown on the same terms:
   only while the instance takes passwords, and only where something here can confirm it is the
   owner). An address typed at "Sign in with password" instead of the profile name. Nothing is
   ever sent to it — there is no mail server behind openGym — so it is not verified either, and a
   forgotten password is still reset by the admin's code. Setting, changing and removing it ask
   the proof a password does (ProveOwner): a copied session must not choose how the owner signs
   in. `status` is GET /api/account/password, whose `email` only the owner ever gets. */
function EmailRow({ status, done }: Omit<AccountStatusSheetProps, 'close'>) {
  const subtitle =
    status.email && !status.set
      ? `“${status.email}” is saved, but signs in only once this profile has a password.`
      : status.email
        ? `Sign in with “${status.email}” instead of your name`
        : 'Not set. Lets you sign in with an e-mail instead of your name.'
  return (
    <Row
      icon="envelope"
      iconTint="var(--blue)"
      title="Sign-in e-mail"
      subtitle={subtitle}
      accessory="chevron"
      onClick={() => ui().openSheet((close) => <EmailSheet status={status} close={close} done={done} />)}
    />
  )
}

// Two steps: the address first, checked here before any passkey prompt opens, then the proof,
// which carries the save. An address in use is only refused after the proof (the server's rule,
// so that asking costs something), and is said on the proof step.
export function EmailSheet({ status, close, done }: AccountStatusSheetProps) {
  const [email, setEmail] = useState(status.email || '')
  const [step, setStep] = useState<'edit' | 'confirm'>('edit')
  const [err, setErr] = useState<string | null>(null)
  const clean = email.trim()
  const next = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const bad =
      !clean || !looksLikeEmail(clean)
        ? 'That is not an e-mail address.'
        : foldEmail(clean) === status.email
          ? 'That is already your sign-in e-mail.'
          : null
    if (bad) {
      setErr(bad)
      return
    }
    setErr(null)
    setStep('confirm')
  }
  const save = async (proof: OwnerProofBody) => {
    await api('/api/account/email', { method: 'POST', body: JSON.stringify({ email: clean, ...proof }) })
    close()
    done()
    toast('E-mail saved')
  }
  const remove = () =>
    ui().openSheet((c) => (
      <RemoveEmailSheet
        status={status}
        close={c}
        done={() => {
          close()
          done()
        }}
      />
    ))
  return (
    <>
      <h3>{status.email ? 'Change sign-in e-mail' : 'Add a sign-in e-mail'}</h3>
      <div className="muted small" style={{ marginBottom: 14 }}>
        Type it at “Sign in with password” instead of your profile name. We never send anything to it; a forgotten
        password is still reset by your admin.
      </div>
      {step === 'edit' ? (
        <>
          <form onSubmit={next} noValidate>
            <input
              className="input"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="E-mail address"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              {...field}
            />
            {err && (
              <div className="small" role="alert" style={errStyle}>
                {err}
              </div>
            )}
            <div style={{ height: 12 }} />
            <Button type="submit" variant="primary">
              Continue
            </Button>
          </form>
          {status.email && (
            <>
              <div style={{ height: 8 }} />
              <button type="button" className="btn danger" onClick={remove}>
                Remove e-mail
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <div className="small" style={{ marginBottom: 6, fontWeight: 600, overflowWrap: 'anywhere' }}>
            {clean}
          </div>
          <div className="dim small" style={{ marginBottom: 14 }}>
            First confirm that it is you.
          </div>
          <ProveOwner passkey={(status.passkeys ?? 0) > 0} password={!!status.set} submitText="Save" onProof={save} />
          <div style={{ height: 8 }} />
          <Button type="button" variant="ghost" className="dim" onClick={() => setStep('edit')}>
            Back
          </Button>
        </>
      )}
    </>
  )
}

function RemoveEmailSheet({ status, close, done }: AccountStatusSheetProps) {
  const remove = async (proof: OwnerProofBody) => {
    await api('/api/account/email', { method: 'DELETE', body: JSON.stringify(proof) })
    close()
    done()
    toast('E-mail removed')
  }
  return (
    <>
      <h3>Remove your sign-in e-mail?</h3>
      <div className="muted small" style={{ marginBottom: 6 }}>
        Afterwards you sign in with your profile name only.
      </div>
      <div className="dim small" style={{ marginBottom: 14 }}>
        First confirm that it is you.
      </div>
      <ProveOwner
        passkey={(status.passkeys ?? 0) > 0}
        password={!!status.set}
        danger
        submitText="Remove"
        onProof={remove}
      />
      <div style={{ height: 8 }} />
      <Button type="button" variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}
