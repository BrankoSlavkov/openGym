/** @jsxImportSource @solidjs/web */
// Settings → Account (migration-plan.md, D1; was AccountPage.tsx), drawn by the React Settings
// through a SolidIsland (settings-solid-pages.solid.tsx) until the Settings shell is Solid (D4).
// It is drawn afresh for each account (PerAccount): its rows, their reads and the sheets they open
// belong to the account signed in when they were drawn (data/account-auth.solid.ts AccountScope), so
// a late answer for the account before is never shown or acted on for the next one.
import { createMemo, Match, Show, Switch, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { DEMO, REPO } from '../../lib/demo.ts'
import { referencedFiles } from '../../lib/media-refs.ts'
import { accountScope } from '../../data/account-auth.solid.ts'
import { Section, Row } from '../../components/ui.solid.ts'
import { showsConnection, showsLocalLine } from '../../components/connection-core.ts'
import PerAccount from '../../components/coach/PerAccount.solid.tsx'
import { ServerSyncSection } from '../../components/account/ServerSyncSection.solid.tsx'
import { DeleteAccountRow } from '../../components/account/DeleteAccount.solid.tsx'
import { AvatarSection } from '../../components/avatar/AvatarSection.solid.tsx'
import { nav } from '../../lib/nav.ts'
import { SignedInRows } from './account/SignedInRows.solid.tsx'
import { GuestRows } from './account/GuestRows.solid.tsx'
import { doExport, doExportZip, resetDemo } from './account/account-leave.ts'

function DemoRows() {
  return (
    <>
      <Row
        icon="info"
        iconTint="var(--acc)"
        title="You’re in the demo"
        subtitle="Example data, stored only in this browser. Go wild and change anything you like."
      />
      <Row icon="reset" iconTint="var(--blue)" title="Reset demo data" accessory="chevron" onClick={resetDemo} />
      <Row
        icon="rocket"
        iconTint="var(--indigo)"
        title="Self-host RepLedger"
        subtitle="Passkey sign-in, sync across your devices, your own data."
        accessory="chevron"
        onClick={() => window.open(REPO, '_blank', 'noopener')}
      />
    </>
  )
}

function AccountView() {
  const scope = untrack(accountScope)
  const user = useStore.select((s) => s.user)
  // Whether any custom exercise has a photo or video: the delete sheet then offers the .zip export.
  const hasMedia = useStore.select((s) => referencedFiles(s.S).length > 0)
  // The connection banner already says this to a guest; the line is for when it is switched off,
  // or its × hid it (#454).
  const localLine = useStore.select((s) => showsConnection(s.S) && showsLocalLine(s.S))
  const signedIn = createMemo(() => (DEMO ? null : user()))
  return (
    <>
      {/* The profile picture (lib/avatar.ts): every mode but the demo, kept like any other photo. */}
      <Show when={!DEMO}>
        <AvatarSection name={user()?.name || null} signedIn={!!user()} />
      </Show>
      {/* The server: which one, which account, how that stands, "Sync now". The account rows
          follow in their own block. */}
      <Show when={signedIn()}>
        <ServerSyncSection />
      </Show>
      <Section title={DEMO ? 'Demo' : 'Account'} footer={null}>
        <Switch fallback={<GuestRows />}>
          <Match when={DEMO}>
            <DemoRows />
          </Match>
          <Match when={signedIn()}>{(u) => <SignedInRows scope={scope} user={u()} />}</Match>
        </Switch>
      </Section>
      {/* Signed in: the account can be deleted from here. A guest has no account; "Reset
          everything" in Data & backup wipes this browser. */}
      <Show when={signedIn()}>
        <Section>
          <DeleteAccountRow
            scope={scope}
            exportBackup={doExport}
            exportBackupZip={doExportZip}
            hasMedia={hasMedia()}
            done={() => nav('/home')}
          />
        </Section>
      </Show>
      <Show when={!user() && !DEMO && !localLine()}>
        <p class="sect-f" style={{ 'margin-top': '-18px', 'margin-bottom': '22px' }}>
          Guest mode: your data lives only in this browser.
        </p>
      </Show>
    </>
  )
}

export default function AccountPage() {
  return <PerAccount of={AccountView} />
}
