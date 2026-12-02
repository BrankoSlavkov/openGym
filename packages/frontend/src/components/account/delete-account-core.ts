// Settings → Account → "Delete my account", the words (migration-plan.md, D1; was in DeleteAccount.tsx).
import { errorInfo } from '../../lib/error-info.ts'
import { passwordError } from '../password/password-core.ts'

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
