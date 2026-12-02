// Settings → Account: Sign out, Sign out everywhere, Reset demo data (migration-plan.md, D1; was in
// AccountPage.tsx), framework-free. None of them wipes this device while the server is missing a
// change: the confirm no longer promises a sync it never checked, and when something is owed, a
// second sheet says how much and offers to try again, to export a backup, or to go ahead anyway with
// the changes kept on this device (components/account/server-leave.ts). Failing, it touches nothing
// local: still signed in here, and the toast says so. Each confirm belongs to the account it was
// opened for: tapped after another one signed in, it does nothing.
import type { SignOutResult } from '../../../store/useStore.ts'
import { useStore } from '../../../store/useStore.ts'
import { useUI } from '../../../store/useUI.ts'
import { nav } from '../../../lib/nav.ts'
import { accountConfirm } from '../../../components/account-sheet.solid.tsx'
import { leaveServer, type LeaveKind } from '../../../components/account/server-leave.ts'
import * as backup from '../backup-actions.ts'

const toast = (msg: string) => useUI.getState().toast(msg)
export const doExport = () => backup.doExport(toast)
export const doExportZip = () => backup.doExportZip(toast)

const KEPT =
  'The changes your server has not seen are kept on this device, and added back when it connects as this account again.'
// A workout running here is kept aside by the sign-out (useStore stashActive): the confirm says so.
const running = () =>
  useStore.getState().S.active
    ? ' ' + 'You have a workout running. It waits on this device until you’re back on this account.'
    : ''

const leave = (kind: LeaveKind, after?: string) =>
  leaveServer(kind, {
    exportBackup: doExport,
    exportBackupZip: doExportZip,
    done: (r: SignOutResult) => {
      nav('/home')
      if (r.stashed) toast(KEPT)
      else if (after) toast(after)
    },
  })

export const signOutHere = () =>
  accountConfirm({
    title: 'Sign out?',
    message:
      'Your data is removed from this browser; your profile on the server keeps it. First it checks that the server has every change. If not, you choose what happens to them.' +
      running(),
    confirmText: 'Sign out',
    danger: true,
    onConfirm: () => void leave('signout'),
  })

export const signOutEverywhere = () =>
  accountConfirm({
    title: 'Sign out everywhere?',
    message:
      'Signs this profile out on every device, including this one. Your passkeys keep working, so you can sign in with them again anytime.' +
      running(),
    confirmText: 'Sign out everywhere',
    danger: true,
    onConfirm: () => void leave('everywhere', 'Signed out on all devices'),
  })

export const resetDemo = () =>
  accountConfirm({
    title: 'Reset demo data?',
    message: 'Puts the example plan, workouts and weigh-ins back the way they started.',
    confirmText: 'Reset',
    onConfirm: () => {
      void useStore.getState().resetDemo()
      nav('/home')
      toast('Demo data reset')
    },
  })
