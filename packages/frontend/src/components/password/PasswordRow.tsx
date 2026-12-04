/** @jsxImportSource @solidjs/web */
/* Settings → Account → Password, for a signed-in browser (migration-plan.md, D1; was PasswordRow in
   PasswordAuth.tsx). A first password needs a passkey ceremony right now (a session on its own could
   be a copied cookie); a change needs the current password, or the passkey when it was forgotten.
   Saving signs every other device out, which the sheet says before anyone taps. */
import { createEffect, createMemo, createSignal, Show } from 'solid-js'
import type { GetAccountPassword200 } from '../../generated/models/index.ts'
import { webauthnOK } from '../../lib/api.ts'
import { readPassword, type AccountScope } from '../../data/account-auth.solid.ts'
import { openAccountSheet } from '../account-sheet.solid.tsx'
import { createAgainOnceReached } from '../passkeys/create-again-once-reached.solid.ts'
import { notReached } from '../passkeys/passkeys-core.ts'
import { Row } from '../ui.solid.ts'
import { PasswordSheet } from './PasswordSheet.solid.tsx'
import { EmailSheet } from './EmailSheet.solid.tsx'

/** A sheet about the profile's password or e-mail: GET /api/account/password, closing, and what runs after a save. */
export interface AccountStatusSheetProps {
  scope: AccountScope
  status: GetAccountPassword200
  close: () => void
  done: () => void
}

// `version` changes when the profile's passkeys do (Settings → Account): whether the password may be
// removed depends on them, so the row asks again.
export function PasswordRow(props: { scope: AccountScope; version?: number }) {
  const [st, setSt] = createSignal<GetAccountPassword200 | null>(null)
  const [unreached, setUnreached] = createSignal(false)
  const load = () =>
    readPassword(props.scope)
      .then((r) => {
        setSt(r)
        setUnreached(false)
      })
      .catch((e) => {
        if (!props.scope.aborted) setUnreached(notReached(e))
      })
  createEffect(
    () => props.version ?? 0,
    () => {
      void load()
    },
  )
  createAgainOnceReached(unreached, load)
  // Nothing here could set a first password without a passkey ceremony.
  const shown = createMemo(() => {
    const s = st()
    return !!s && (!!s.set || (webauthnOK() && !!s.passkeys))
  })
  const blocked = () => !st()?.set && !!st()?.nameTaken
  const subtitle = () => {
    const s = st()
    return blocked()
      ? 'Another profile already signs in with this name.'
      : s?.set
        ? `Set · sign in as “${s.name}”`
        : 'Not set. Handy for signing in where passkeys don’t work.'
  }
  const open = () => {
    const status = st()
    if (blocked() || !status) return
    openAccountSheet((close) => <PasswordSheet scope={props.scope} status={status} close={close} done={load} />)
  }
  return (
    <Show when={shown()}>
      <Row
        icon="key"
        iconTint="var(--orange)"
        title="Password"
        subtitle={subtitle()}
        accessory={blocked() ? 'none' : 'chevron'}
        onClick={blocked() ? undefined : open}
      />
      {/* The server only signs in by an address that belongs to a profile with a password, so
        without one the row is left out; one already saved stays reachable to change or remove. */}
      <Show when={st()?.set || st()?.email}>
        <EmailRow scope={props.scope} status={st() as GetAccountPassword200} done={load} />
      </Show>
    </Show>
  )
}

/* Settings → Account → Sign-in e-mail, right under the password (and shown on the same terms: only
   while the instance takes passwords, and only where something here can confirm it is the owner).
   An address typed at "Sign in with password" instead of the profile name. Nothing is ever sent to
   it — there is no mail server behind openGym — so it is not verified either, and a forgotten
   password is still reset by the admin's code. Setting, changing and removing it ask the proof a
   password does (ProveOwner). `status` is GET /api/account/password, whose `email` only the owner
   ever gets. */
function EmailRow(props: Omit<AccountStatusSheetProps, 'close'>) {
  const subtitle = () =>
    props.status.email && !props.status.set
      ? `“${props.status.email}” is saved, but signs in only once this profile has a password.`
      : props.status.email
        ? `Sign in with “${props.status.email}” instead of your name`
        : 'Not set. Lets you sign in with an e-mail instead of your name.'
  const open = () => {
    const status = props.status
    openAccountSheet((close) => <EmailSheet scope={props.scope} status={status} close={close} done={props.done} />)
  }
  return (
    <Row
      icon="envelope"
      iconTint="var(--blue)"
      title="Sign-in e-mail"
      subtitle={subtitle()}
      accessory="chevron"
      onClick={open}
    />
  )
}
