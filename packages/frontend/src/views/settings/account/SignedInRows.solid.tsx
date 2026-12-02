/** @jsxImportSource @solidjs/web */
// Settings → Account for a signed-in browser (migration-plan.md, D1; was in AccountPage.tsx): the
// pages one level down, this profile's passkeys and the code for another device, the identity
// provider, the password, signing out, and the account's id. A change to the passkeys is read back
// here and by the password row, whose "Remove" depends on there being a passkey.
import { createMemo, createSignal, Errored, lazy, Loading, Show } from 'solid-js'
import { useStore, type StoreUser } from '../../../store/useStore.ts'
import { nav } from '../../../lib/nav.ts'
import { DEMO } from '../../../lib/demo.ts'
import { oidcOn } from '../../../lib/oidc.ts'
import { isOn } from '../../../lib/modules.ts'
import { showsDashboard } from '../../../lib/trainer-core.ts'
import { libraryOn } from '../../../lib/shared-library.ts'
import { passwordOn } from '../../../lib/password-on.ts'
import type { AccountScope } from '../../../data/account-auth.solid.ts'
import { Row } from '../../../components/ui.solid.ts'
import { createPasskeys } from '../../../components/passkeys/create-passkeys.solid.ts'
import { PasskeysRow, DeviceLinkRow } from '../../../components/passkeys/PasskeysRows.solid.tsx'
import { PasswordRow } from '../../../components/password/PasswordRow.solid.tsx'
import { pageVisible } from '../../settings-pages.ts'
import { AccountIdRow } from './AccountIdRow.solid.tsx'
import { signOutEverywhere, signOutHere } from './account-leave.ts'

const OidcRow = lazy(() => import('../../../components/OidcAccount.solid.tsx'))

export function SignedInRows(props: { scope: AccountScope; user: StoreUser }) {
  const config = useStore.select((s) => s.config)
  const community = useStore.select((s) => libraryOn(s.config, s.user) && isOn(s.S, 'community'))
  const modules = useStore.select((s) => s.S.modules)
  const trainer = createMemo(() =>
    pageVisible('trainer', {
      user: props.user,
      demo: DEMO,
      trainers: !!config()?.trainers?.on,
      mod: (id) => isOn({ modules: modules() }, id),
    }),
  )
  // This profile's passkeys and the code for another device (#95).
  const passkeys = createPasskeys(props.scope, () => !DEMO)
  const [credsV, setCredsV] = createSignal(0)
  const credsChanged = () => {
    void passkeys.load()
    setCredsV((v) => v + 1)
  }
  return (
    <>
      <Show when={community()}>
        <Row
          icon="globe"
          iconTint="var(--blue)"
          title="Community"
          subtitle="What people on this server shared"
          accessory="chevron"
          onClick={() => nav('/community')}
        />
      </Show>
      <Show when={props.user.admin}>
        <Row
          icon="crown"
          iconTint="var(--indigo)"
          title="Admin dashboard"
          accessory="chevron"
          onClick={() => nav('/admin')}
        />
      </Show>
      <Show when={trainer()}>
        <Row
          icon="personCircle"
          iconTint="var(--acc)"
          title={'Trainer & gym'}
          subtitle="Who sees what of your training"
          accessory="chevron"
          onClick={() => nav('/settings/trainer')}
        />
      </Show>
      <Show when={trainer() && showsDashboard(config())}>
        <Row
          icon="clipboard"
          iconTint="var(--orange)"
          title="Trainer dashboard"
          subtitle="The people you train, and how they are doing"
          accessory="chevron"
          onClick={() => nav('/trainer')}
        />
      </Show>
      <PasskeysRow scope={props.scope} state={passkeys.st()} changed={credsChanged} />
      <Show when={oidcOn(config())}>
        <Errored fallback={null}>
          <Loading fallback={null}>
            <OidcRow state={passkeys.st()} changed={credsChanged} />
          </Loading>
        </Errored>
      </Show>
      <DeviceLinkRow scope={props.scope} state={passkeys.st()} />
      <Show when={passwordOn(config())}>
        <PasswordRow scope={props.scope} version={credsV()} />
      </Show>
      <Row icon="signOut" iconTint="var(--red)" title="Sign out" danger onClick={signOutHere} />
      <Row
        icon="shield"
        iconTint="var(--red)"
        title="Sign out everywhere"
        subtitle="Ends this profile’s sessions on all your devices."
        danger
        onClick={signOutEverywhere}
      />
      <AccountIdRow id={props.user.id} />
    </>
  )
}
