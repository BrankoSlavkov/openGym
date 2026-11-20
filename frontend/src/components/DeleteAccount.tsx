// Settings → Account → "Delete my account". The server removes the profile and everything in it
// (POST /api/account/delete, the same clean-up as the admin's delete); the store then leaves this
// device where a sign-out does (useStore deleteAccount). Two steps: the sheet offers the backup
// export first (the very one Data & backup has, handed in by Settings) and asks for the
// account's name typed back; then the owner's proof, the same step the other changes to a way in
// ask (ProveOwner): a passkey, or the current password where it counts. The proof carries the
// delete. Shown only while signed in: a guest has no account, and "Reset everything" is how it
// wipes its data.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { PasskeyList } from '../generated/models/index.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { api } from '../lib/api.ts'
import { errorInfo } from '../lib/error-info.ts'

import { passwordError, ProveOwner, type OwnerProofBody } from './PasswordAuth.tsx'
import { Row, Button } from './ui.tsx'

const errStyle = { color: 'var(--red)', marginTop: 10 }

// The server's answer in the UI language, by its `code` (api/openapi.yaml, /api/account/delete).
// The proof's refusals (a wrong password, a passkey that did not verify, a pause) are worded the
// way the other proved changes word them; a passkey prompt that failed on this device says so.
export function deleteAccountError(e: unknown) {
  const info = errorInfo(e)
  switch (info.data?.code) {
    case 'confirm-name':
      return 'That is not your account name.'
    case 'last-admin':
      return 'You’re the only admin here, and other profiles still use this server. Make someone else an admin first.'
  }
  if (info.data?.code || info.status === 429) return passwordError(e)
  if (info.status == null && info.name && info.name !== 'TypeError' && info.name !== 'Error')
    return 'Your passkey could not be confirmed.'
  return 'Couldn’t delete the account. Nothing was removed.'
}

/** The row's props: the backup exports Data & backup offers, and what runs once the account is gone. */
export interface DeleteAccountRowProps {
  exportBackup: () => unknown
  exportBackupZip?: () => unknown
  hasMedia?: boolean
  done?: () => void
}
export interface DeleteAccountSheetProps extends DeleteAccountRowProps {
  close: () => void
}
export function DeleteAccountSheet({ close, exportBackup, exportBackupZip, hasMedia, done }: DeleteAccountSheetProps) {
  const user = useStore((s) => s.user)
  const [typed, setTyped] = useState('')
  const [step, setStep] = useState<'name' | 'confirm'>('name')
  const [proofs, setProofs] = useState<PasskeyList | null>(null) // GET /api/account/passkeys: what can prove it is them
  const [err, setErr] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  const name = user?.name || ''
  const match = !!name && typed.trim() === name
  useEffect(() => {
    setTimeout(() => ref.current?.focus(), 250)
  }, [])
  // Read as the sheet opens, so the proof step is ready by the time the name is typed.
  useEffect(() => {
    api<PasskeyList>('/api/account/passkeys')
      .then(setProofs)
      .catch((e) => setErr(deleteAccountError(e)))
  }, [])
  const next = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    if (!match) return
    setStep('confirm')
  }
  const remove = async (proof: OwnerProofBody) => {
    await useStore.getState().deleteAccount(typed.trim(), proof)
    close()
    useUI.getState().toast('Your account is gone. Thanks for every rep.')
    done?.()
  }
  const passkey = (proofs?.passkeys?.length || 0) > 0
  const password = !!proofs?.password
  // The server already knows the delete would be refused (the only admin, with others on the
  // server): said up front, so nobody types their name and answers a passkey prompt for nothing.
  const blocked = proofs?.deleteBlocked === 'last-admin' ? deleteAccountError({ data: { code: 'last-admin' } }) : null
  return (
    <>
      <h3>Delete your account?</h3>
      <div className="muted small" style={{ marginBottom: 14, lineHeight: 1.5 }}>
        Your profile, workouts, body weight, photos and videos are deleted from this server for good. There is no undo,
        and not even your admin can bring them back.
      </div>
      {step === 'name' ? (
        <>
          <div className="small" style={{ marginBottom: 8 }}>
            Want a copy first? Export a backup. You can import it into openGym anytime.
          </div>
          {hasMedia && exportBackupZip ? (
            <Button icon="share" onClick={exportBackupZip}>
              {'Export with photos & videos (.zip)'}
            </Button>
          ) : (
            <Button icon="share" onClick={exportBackup}>
              Export backup (JSON)
            </Button>
          )}
          {blocked ? (
            <div className="small" role="alert" style={errStyle}>
              {blocked}
            </div>
          ) : (
            <form onSubmit={next} noValidate style={{ marginTop: 18 }}>
              <label className="small" htmlFor="delete-account-name" style={{ display: 'block', marginBottom: 6 }}>
                {`Type ${name} to confirm.`}
              </label>
              <input
                ref={ref}
                id="delete-account-name"
                className="input"
                placeholder="Account name"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
              <div style={{ height: 14 }} />
              <button type="submit" className="btn danger" disabled={!match}>
                Continue
              </button>
            </form>
          )}
          <div style={{ height: 8 }} />
          <Button variant="ghost" className="dim" onClick={close}>
            Cancel
          </Button>
        </>
      ) : (
        <>
          <div className="dim small" style={{ marginBottom: 14 }}>
            First confirm that it is you.
          </div>
          {!proofs ? (
            err ? (
              <div className="small" role="alert" style={errStyle}>
                {err}
              </div>
            ) : (
              <div className="dim small">Loading…</div>
            )
          ) : (
            <ProveOwner
              passkey={passkey}
              password={password}
              explain={deleteAccountError}
              danger
              submitText="Delete forever"
              onProof={remove}
            />
          )}
          <div style={{ height: 8 }} />
          <Button type="button" variant="ghost" className="dim" onClick={() => setStep('name')}>
            Back
          </Button>
        </>
      )}
    </>
  )
}

// The row on the Account page. `done` runs once the account is gone (Settings goes home).
export function DeleteAccountRow(props: DeleteAccountRowProps) {
  const open = () => useUI.getState().openSheet((close) => <DeleteAccountSheet {...props} close={close} />)
  return (
    <Row
      icon="trash"
      iconTint="var(--red)"
      title="Delete my account"
      subtitle="Removes your profile and everything in it from this server."
      danger
      onClick={open}
    />
  )
}
