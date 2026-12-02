import { useState } from 'react'
import type { ProfileState, SignOutResult, StoreState, StoreUser } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { showsDashboard } from '../../lib/trainer-core.ts'
import { oidcOn } from '../../lib/oidc.ts'
import { webauthnOK } from '../../lib/api.ts'
import { DEMO, REPO } from '../../lib/demo.ts'
import { confirmSheet } from '../../sheets.tsx'
import { showsConnection, showsLocalLine } from '../../components/connection-core.ts'
import { ServerSyncSection, KeptChangesRows, leaveServer, passkeySignIn } from '../../components/ServerSync.tsx'
import type { LeaveKind } from '../../components/ServerSync.tsx'
import { PasswordRow, openPasswordSignIn, openPasswordRegister } from '../../components/PasswordAuth.tsx'
import { usePasskeys, PasskeysRow, DeviceLinkRow, openDeviceLinkRedeem } from '../../components/Passkeys.tsx'
import OidcAccountIsland from './OidcAccountIsland.tsx'
import { DeleteAccountRow } from '../../components/DeleteAccount.tsx'
import { AvatarSection } from '../../components/Avatar.tsx'
import { Section, Row } from '../../components/ui.tsx'
import { pageVisible, type SettingsCtx } from '../settings-pages.ts'
import { AccountIdRow } from './AccountIdRow.tsx'
import { RegisterInline } from './RegisterInline.tsx'
import type { Nav } from './page-props.ts'

interface AccountPageProps {
  S: ProfileState
  user: StoreUser | null
  config: StoreState['config']
  ctx: SettingsCtx
  pwOn: boolean
  community: boolean
  hasMedia: boolean
  setUser: StoreState['setUser']
  pullState: StoreState['pullState']
  pushState: StoreState['pushState']
  resetDemo: StoreState['resetDemo']
  toast: (msg: string) => void
  nav: Nav
  doExport: () => Promise<void>
  doExportZip: () => Promise<void>
}
// Settings → Account.
export function AccountPage(props: AccountPageProps) {
  const { S, user, config, ctx, pwOn, community, hasMedia, setUser, pullState, pushState, resetDemo, toast, nav } =
    props
  const { doExport, doExportZip } = props
  // This profile's passkeys and the code for another device (#95). A change to them is read back
  // here and by the password row, whose "Remove" depends on there being a passkey.
  const passkeys = usePasskeys(!!user && !DEMO)
  const [credsV, setCredsV] = useState(0)
  const credsChanged = () => {
    void passkeys.load()
    setCredsV((v) => v + 1)
  }
  const registerHere = () =>
    useUI
      .getState()
      .openSheet((close) => (
        <RegisterInline close={close} setUser={setUser} pushState={pushState} pullState={pullState} toast={toast} />
      ))
  /* Sign out, Sign out everywhere. None of them wipes this device while the
     server is missing a change: the confirm no longer promises a sync it never checked, and when
     something is owed, a second sheet says how much and offers to try again, to export a backup,
     or to go ahead anyway with the changes kept on this device (components/ServerSync.jsx).
     Failing, it touches
     nothing local: still signed in here, and the toast says so. */
  const kept =
    'The changes your server has not seen are kept on this device, and added back when it connects as this account again.'
  // A workout running here is kept aside by the sign-out (useStore stashActive): the confirm says so.
  const running = () =>
    S.active ? ' ' + 'You have a workout running. It waits on this device until you’re back on this account.' : ''
  const leave = (kind: LeaveKind, after?: string) =>
    leaveServer(kind, {
      exportBackup: doExport,
      exportBackupZip: doExportZip,
      done: (r: SignOutResult) => {
        nav('/home')
        if (r.stashed) toast(kept)
        else if (after) toast(after)
      },
    })

  const signOutHere = () =>
    confirmSheet({
      title: 'Sign out?',
      message:
        'Your data is removed from this browser; your profile on the server keeps it. First it checks that the server has every change. If not, you choose what happens to them.' +
        running(),
      confirmText: 'Sign out',
      danger: true,
      onConfirm: () => leave('signout'),
    })
  const signOutEverywhere = () =>
    confirmSheet({
      title: 'Sign out everywhere?',
      message:
        'Signs this profile out on every device, including this one. Your passkeys keep working, so you can sign in with them again anytime.' +
        running(),
      confirmText: 'Sign out everywhere',
      danger: true,
      onConfirm: () => leave('everywhere', 'Signed out on all devices'),
    })
  return (
    <>
      {/* The profile picture (lib/avatar.js): every mode but the demo, kept like any other photo. */}
      {!DEMO && <AvatarSection name={user?.name || null} signedIn={!!user} />}
      {/* The server: which one, which account, how that stands, "Sync now". The account rows
          follow in their own block. */}
      {user && !DEMO && <ServerSyncSection />}

      <Section title={DEMO ? 'Demo' : 'Account'} footer={null}>
        {DEMO ? (
          <>
            <Row
              icon="info"
              iconTint="var(--acc)"
              title="You’re in the demo"
              subtitle="Example data, stored only in this browser. Go wild and change anything you like."
            />
            <Row
              icon="reset"
              iconTint="var(--blue)"
              title="Reset demo data"
              accessory="chevron"
              onClick={() =>
                confirmSheet({
                  title: 'Reset demo data?',
                  message: 'Puts the example plan, workouts and weigh-ins back the way they started.',
                  confirmText: 'Reset',
                  onConfirm: () => {
                    void resetDemo()
                    nav('/home')
                    toast('Demo data reset')
                  },
                })
              }
            />
            <Row
              icon="rocket"
              iconTint="var(--indigo)"
              title="Self-host RepLedger"
              subtitle="Passkey sign-in, sync across your devices, your own data."
              accessory="chevron"
              onClick={() => window.open(REPO, '_blank', 'noopener')}
            />
          </>
        ) : user ? (
          <>
            {community && (
              <Row
                icon="globe"
                iconTint="var(--blue)"
                title="Community"
                subtitle="What people on this server shared"
                accessory="chevron"
                onClick={() => nav('/community')}
              />
            )}
            {user.admin && (
              <Row
                icon="crown"
                iconTint="var(--indigo)"
                title="Admin dashboard"
                accessory="chevron"
                onClick={() => nav('/admin')}
              />
            )}
            {pageVisible('trainer', ctx) && (
              <Row
                icon="personCircle"
                iconTint="var(--acc)"
                title={'Trainer & gym'}
                subtitle="Who sees what of your training"
                accessory="chevron"
                onClick={() => nav('/settings/trainer')}
              />
            )}
            {pageVisible('trainer', ctx) && showsDashboard(config) && (
              <Row
                icon="clipboard"
                iconTint="var(--orange)"
                title="Trainer dashboard"
                subtitle="The people you train, and how they are doing"
                accessory="chevron"
                onClick={() => nav('/trainer')}
              />
            )}
            <PasskeysRow state={passkeys.st} changed={credsChanged} />
            {oidcOn(config) && <OidcAccountIsland state={passkeys.st} changed={credsChanged} />}
            <DeviceLinkRow state={passkeys.st} />
            {pwOn && <PasswordRow version={credsV} />}
            <Row icon="signOut" iconTint="var(--red)" title="Sign out" danger onClick={signOutHere} />
            <Row
              icon="shield"
              iconTint="var(--red)"
              title="Sign out everywhere"
              subtitle="Ends this profile’s sessions on all your devices."
              danger
              onClick={signOutEverywhere}
            />
            <AccountIdRow id={user.id} />
          </>
        ) : webauthnOK() ? (
          <>
            <Row
              icon="plusCircle"
              iconTint="var(--acc)"
              title="Create passkey profile"
              subtitle="Keeps your data safe and separate per person."
              accessory="chevron"
              onClick={registerHere}
            />
            <Row
              icon="fingerprint"
              iconTint="var(--blue)"
              title="Sign in with passkey"
              accessory="chevron"
              onClick={passkeySignIn}
            />
            {/* The Login screen offers both of these; a guest who skipped it had no way to either from here. */}
            {pwOn && (
              <Row
                icon="plusCircle"
                iconTint="var(--orange)"
                title="Create profile with a password"
                accessory="chevron"
                onClick={openPasswordRegister}
              />
            )}
            {pwOn && (
              <Row
                icon="key"
                iconTint="var(--orange)"
                title="Sign in with password"
                accessory="chevron"
                onClick={() => openPasswordSignIn()}
              />
            )}
            <Row
              icon="qr"
              iconTint="var(--blue)"
              title="Use a code from your other device"
              accessory="chevron"
              onClick={openDeviceLinkRedeem}
            />
            <KeptChangesRows />
          </>
        ) : pwOn ? (
          <>
            {/* No passkeys in this browser (plain http on a LAN address, say): a password is the way in. */}
            <Row
              icon="plusCircle"
              iconTint="var(--acc)"
              title="Create new profile"
              subtitle="Keeps your data safe and separate per person."
              accessory="chevron"
              onClick={openPasswordRegister}
            />
            <Row
              icon="key"
              iconTint="var(--orange)"
              title="Sign in with password"
              accessory="chevron"
              onClick={() => openPasswordSignIn()}
            />
            <KeptChangesRows />
          </>
        ) : (
          <>
            <Row icon="lock" iconTint="var(--grey)" title="Passkeys not supported in this browser." />
            <KeptChangesRows />
          </>
        )}
      </Section>
      {/* Signed in: the account can be deleted from here. A guest has no account; "Reset
          everything" in Data & backup wipes this browser. */}
      {user && !DEMO && (
        <Section>
          <DeleteAccountRow
            exportBackup={doExport}
            exportBackupZip={doExportZip}
            hasMedia={hasMedia}
            done={() => nav('/home')}
          />
        </Section>
      )}
      {/* The connection banner already says this to a guest; the line is for when it is switched
          off, or its × hid it (#454). */}
      {!user && !DEMO && !(showsConnection(S) && showsLocalLine(S)) && (
        <p className="sect-f" style={{ marginTop: -18, marginBottom: 22 }}>
          Guest mode: your data lives only in this browser.
        </p>
      )}
    </>
  )
}
