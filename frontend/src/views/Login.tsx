import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { webauthnOK, passkeyLogin, passkeyRegister, passkeyError, bio } from '../lib/api.ts'
import { errorInfo } from '../lib/error-info.ts'
import { hasData } from '../store/useStore.ts'
import { DEMO, REPO } from '../lib/demo.ts'
import { guestAllowed } from '../lib/guest.ts'
import { useState, useRef, useEffect, type CSSProperties } from 'react'
import BrandLogo from '../components/BrandLogo.tsx'
import { Button, Segmented } from '../components/ui.tsx'
import { askAddDeviceData } from '../sheets.tsx'
import { passwordOn, PasswordRegisterForm, openPasswordSignIn } from '../components/PasswordAuth.tsx'
import { openDeviceLinkRedeem } from '../components/Passkeys.tsx'
import { openLostAccess } from '../components/LostAccess.tsx'
import {
  oidcOn,
  oidcOnly,
  oidcLabel,
  startWebSignIn,
  oidcArrival,
  clearOidcArrival,
  oidcErrorText,
} from '../lib/oidc.ts'

// A passkey prompt the person closed is their answer, not a failure to report.
const dismissed = (e: unknown) => {
  const { name } = errorInfo(e)
  return name === 'NotAllowedError' || name === 'AbortError'
}

function RegisterSheet({ close }: { close: () => void }) {
  const { setUser, pushState, pullState, loadConfig } = useStore()
  const config = useStore((s) => s.config)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const inviteOnly = !!config?.invite_only
  // A password is offered only where the instance allows it (#118), and is the only choice in a
  // browser that cannot make a passkey. Where both work, the passkey stays the first one.
  const pwOn = passwordOn(config)
  const [how, setHow] = useState<'passkey' | 'password'>(webauthnOK() ? 'passkey' : 'password')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    setTimeout(() => ref.current?.focus(), 250)
  }, [])
  // Boot already fetched this; retry here only if that attempt failed, so the invite field still
  // appears on an instance whose config arrived late rather than never.
  useEffect(() => {
    void loadConfig()
  }, [loadConfig])
  const go = async () => {
    const n = name.trim()
    if (!n) {
      useUI.getState().toast('Enter a name')
      return
    }
    if (inviteOnly && !code.trim()) {
      useUI.getState().toast('An invite code is required')
      return
    }
    try {
      const u = await passkeyRegister(n, code.trim())
      setUser(u)
      close()
      if (hasData(useStore.getState().S)) {
        await pushState()
        useUI.getState().toast('Profile created, and this device’s data moved into it')
      } else {
        await pullState()
        useUI.getState().toast(`Welcome, ${u.name}`)
      }
    } catch (e) {
      if (!dismissed(e)) useUI.getState().toast(passkeyError(e, 'Registration failed'))
    }
  }
  const choose = pwOn && webauthnOK() && (
    <>
      <Segmented
        options={[
          { value: 'passkey', label: 'Passkey', icon: 'fingerprint' },
          { value: 'password', label: 'Password', icon: 'key' },
        ]}
        value={how}
        onChange={setHow}
      />
      <div style={{ height: 12 }} />
    </>
  )
  if (pwOn && how === 'password')
    return (
      <>
        <h3>Create your profile</h3>
        {choose}
        <div className="muted small" style={{ marginBottom: 14 }}>
          Pick a name and a password. You sign in with both.
        </div>
        <PasswordRegisterForm
          close={close}
          inviteOnly={inviteOnly}
          name={name}
          setName={setName}
          code={code}
          setCode={setCode}
        />
      </>
    )
  return (
    <>
      <h3>Create your profile</h3>
      {choose}
      <div className="muted small" style={{ marginBottom: 14 }}>
        {`Pick a name, then confirm with ${bio()}. The passkey lives on your device, so no password needed.`}
      </div>
      <input
        ref={ref}
        className="input"
        placeholder="Your name"
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {inviteOnly && (
        <>
          <div style={{ height: 10 }} />
          <input
            className="input"
            placeholder="Invite code"
            maxLength={40}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            style={{ letterSpacing: '.14em', fontWeight: 600, textAlign: 'center' }}
          />
          <div className="dim small" style={{ marginTop: 6 }}>
            This app is invite-only. Enter the code you were given.
          </div>
        </>
      )}
      <div style={{ height: 12 }} />
      <Button variant="primary" onClick={go}>
        Create passkey
      </Button>
    </>
  )
}

export default function Login() {
  const { setUser, adoptProfile, setGuest } = useStore()
  const config = useStore((s) => s.config)
  const canGuest = guestAllowed(config)
  const pwOn = passwordOn(config)
  const register = () => useUI.getState().openSheet((close) => <RegisterSheet close={close} />)
  // Sign in with the identity provider (OIDC): first where the server offers it, the only button
  // with OIDC_ONLY, where passkeys are left for admins one tap further down.
  const sso = oidcOn(config)
  const ssoOnly = oidcOnly(config)
  const label = oidcLabel(config)
  const [ssoBack] = useState(() => oidcArrival()?.error || null)
  const [leaving, setLeaving] = useState(false)
  const [adminWay, setAdminWay] = useState(false)
  useEffect(() => {
    if (ssoBack) clearOidcArrival()
  }, [ssoBack])
  // Back from the provider with the browser's back button: the page comes out of the cache as it
  // was left, so the button wakes up again.
  useEffect(() => {
    const f = () => setLeaving(false)
    window.addEventListener('pageshow', f)
    return () => window.removeEventListener('pageshow', f)
  }, [])
  const ssoGo = () => {
    setLeaving(true)
    startWebSignIn()
  }
  const ssoButton = sso && (
    <>
      <Button variant="primary" icon="shield" onClick={ssoGo} disabled={leaving} aria-busy={leaving || undefined}>
        {leaving ? `Off to ${label}…` : `Sign in with ${label}`}
      </Button>
      <div style={{ height: 10 }} />
    </>
  )
  const ssoNote = ssoBack && ssoBack !== 'cancelled' && (
    <div className="card small" role="alert" style={{ textAlign: 'start', marginBottom: 14, color: 'var(--red)' }}>
      {oidcErrorText(ssoBack, label)}
    </div>
  )
  const signIn = async () => {
    try {
      const u = await passkeyLogin()
      setUser(u, { adopt: true })
      await adoptProfile(askAddDeviceData)
      useUI.getState().toast(`Welcome back, ${u.name}`)
    } catch (e) {
      if (!dismissed(e)) useUI.getState().toast(passkeyError(e, 'Sign-in failed'))
    }
  }
  const head = (
    <>
      {/* The official lockup (assets/logo), not an icon from the app's set. */}
      <h1 style={{ margin: '0 0 10px', display: 'flex', justifyContent: 'center' }}>
        <BrandLogo size={36} />
      </h1>
    </>
  )
  const wrap: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    minHeight: '78vh',
    textAlign: 'center',
  }

  // Demo build: no backend to sign in against — the only way in is the local guest profile.
  if (DEMO)
    return (
      <div className="narrow" style={wrap}>
        {head}
        <div className="muted" style={{ marginBottom: 30 }}>
          Live demo. Everything stays in this browser.
        </div>
        <Button variant="primary" icon="play" onClick={() => setGuest(true)}>
          Start the demo
        </Button>
        <div className="card small muted" style={{ textAlign: 'start', marginTop: 16 }}>
          This demo runs entirely in your browser on example data. Nothing is sent anywhere. Passkey sign-in and sync
          across your devices come with the openGym server, which you get by self-hosting it.
        </div>
        <div className="dim small" style={{ marginTop: 22, lineHeight: 1.6 }}>
          <a href={REPO} target="_blank" rel="noopener">
            Self-host it in a minute →
          </a>
        </div>
      </div>
    )

  if (ssoOnly)
    return (
      <div className="narrow" style={wrap}>
        {head}
        <div className="muted" style={{ marginBottom: 34 }}>
          Your workouts. Your weights. Your profile.
        </div>
        {ssoNote}
        {ssoButton}
        {canGuest && (
          <Button variant="ghost" className="dim" onClick={() => setGuest(true)}>
            Continue without account
          </Button>
        )}
        <div className="dim small" style={{ marginTop: 26, lineHeight: 1.5 }}>
          {`This server signs everyone in with ${label}. New here? Signing in makes your profile.`}
        </div>
        {/* The break-glass way: an admin's passkey still works when the provider is down. */}
        {webauthnOK() &&
          (adminWay ? (
            <>
              <div style={{ height: 14 }} />
              <Button icon="fingerprint" onClick={signIn}>
                Sign in with passkey
              </Button>
            </>
          ) : (
            <Button variant="ghost" className="dim" onClick={() => setAdminWay(true)} style={{ marginTop: 10 }}>
              Admin? Use your passkey
            </Button>
          ))}
      </div>
    )

  return (
    <div className="narrow" style={wrap}>
      {head}
      <div className="muted" style={{ marginBottom: 34 }}>
        Your workouts. Your weights. Your profile.
      </div>
      {ssoNote}
      {ssoButton}
      {webauthnOK() ? (
        <>
          <Button variant={sso ? undefined : 'primary'} icon="fingerprint" onClick={signIn}>
            Sign in with passkey
          </Button>
          <div style={{ height: 10 }} />
          {pwOn && (
            <>
              <Button icon="key" onClick={() => openPasswordSignIn()}>
                Sign in with password
              </Button>
              <div style={{ height: 10 }} />
            </>
          )}
          <Button icon="plusCircle" onClick={register}>
            Create new profile
          </Button>
          {/* Already signed in on another device: a code from there gives this one a passkey of
            its own (#95), instead of a new, empty profile. */}
          <div style={{ height: 10 }} />
          <Button variant="ghost" className="dim" icon="qr" onClick={openDeviceLinkRedeem}>
            Use a code from your other device
          </Button>
          {/* No device signs you in any more (#584): what to try, and where a recovery code goes. */}
          <Button variant="ghost" className="dim" onClick={openLostAccess}>
            Lost access?
          </Button>
          {canGuest && <div style={{ height: 4 }} />}
        </>
      ) : pwOn ? (
        <>
          {sso && <div style={{ height: 4 }} />}
          {/* Plain http on a LAN address, or a browser without passkey support: the password is
            the way in, and the only way to create a profile from here. */}
          <div className="card small muted" style={{ textAlign: 'start', marginBottom: 14 }}>
            This browser doesn't support passkeys. Sign in with your name and password instead.
          </div>
          <Button variant="primary" icon="key" onClick={() => openPasswordSignIn()}>
            Sign in with password
          </Button>
          <div style={{ height: 10 }} />
          <Button icon="plusCircle" onClick={register}>
            Create new profile
          </Button>
          <Button variant="ghost" className="dim" onClick={openLostAccess}>
            Lost access?
          </Button>
          {canGuest && <div style={{ height: 10 }} />}
        </>
      ) : sso ? null : (
        <div className="card small muted" style={{ textAlign: 'start' }}>
          {canGuest
            ? "This browser doesn't do passkeys, but you can still use openGym locally on this device."
            : // Without passkeys and without the guest entrance there is no way in from this browser,
              // so say that plainly instead of offering a local profile that cannot be created.
              "This browser doesn't support passkeys, and this instance requires an account. Try a browser or device with passkey support."}
        </div>
      )}
      {canGuest && (
        <Button variant="ghost" className="dim" onClick={() => setGuest(true)}>
          Continue without account
        </Button>
      )}
      <div className="dim small" style={{ marginTop: 26, lineHeight: 1.5 }}>
        {pwOn
          ? `Passkeys use ${bio()}. A password works too, where passkeys do not.`
          : `Passkeys use ${bio()}. No passwords to remember.`}
        <br />
        {'Each profile keeps its own plan, workouts & body weight.'}
      </div>
    </div>
  )
}
