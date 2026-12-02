/** @jsxImportSource @solidjs/web */
// Settings → Account for a guest (migration-plan.md, D1; was in AccountPage.tsx): the ways in the
// sign-in screen offers, for someone who skipped it, and the changes a forced sign-out kept here.
import { Match, Show, Switch } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { webauthnOK } from '../../../lib/api.ts'
import { passwordOn } from '../../../lib/password-on.ts'
import { openSolidSheet } from '../../../shell/solid-sheet.ts'
import { Row } from '../../../components/ui.solid.ts'
import { openPasswordSignIn, openPasswordRegister } from '../../../components/password/password-sheets-lazy.ts'
import { openDeviceLinkRedeem } from '../../../components/passkeys/device-link-redeem.ts'
import { passkeySignIn } from '../../../components/account/server-leave.ts'
import { KeptChangesRows } from '../../../components/account/KeptChangesRows.solid.tsx'
import { RegisterInline } from './RegisterInline.solid.tsx'

export function GuestRows() {
  const pwOn = useStore.select((s) => passwordOn(s.config))
  const registerHere = () => openSolidSheet((close) => <RegisterInline close={close} />)
  return (
    <Switch
      fallback={
        <>
          <Row icon="lock" iconTint="var(--grey)" title="Passkeys not supported in this browser." />
          <KeptChangesRows />
        </>
      }
    >
      <Match when={webauthnOK()}>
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
          onClick={() => void passkeySignIn()}
        />
        {/* The Login screen offers both of these; a guest who skipped it had no way to either from here. */}
        <Show when={pwOn()}>
          <Row
            icon="plusCircle"
            iconTint="var(--orange)"
            title="Create profile with a password"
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
        </Show>
        <Row
          icon="qr"
          iconTint="var(--blue)"
          title="Use a code from your other device"
          accessory="chevron"
          onClick={openDeviceLinkRedeem}
        />
        <KeptChangesRows />
      </Match>
      <Match when={pwOn()}>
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
      </Match>
    </Switch>
  )
}
