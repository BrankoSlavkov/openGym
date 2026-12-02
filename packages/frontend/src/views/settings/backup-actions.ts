// Settings → Data & backup, and the sign-out and delete-account sheets that offer a backup on the
// way out: the exports. Import and the photos and videos after a reset are data-actions.ts (Solid
// Data page only; this file stays free of the Solid data layer for the React Settings that imports it).
import { useStore } from '../../store/useStore.ts'
import { todayISO } from '../../lib/format.ts'
import { fetchToStore } from '../../lib/media-sync.ts'

type Toast = (msg: string) => void

// Reads the store at the moment of the tap: the sheet that asks before a sign-out offers it too,
// and the copy it exports is the one that has not reached the server.
export const doExport = async (toast: Toast) => {
  const json = JSON.stringify(useStore.getState().S, null, 2)
  const name = 'opengym-backup-' + todayISO() + '.json'
  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
  toast('Backup exported')
}
// "Export with photos & videos": the same JSON plus every file the state refers to, in a zip
// (lib/backup-media.js). Signed in, a file this device never downloaded is fetched for it; one
// nobody has is left out and counted. The sign-out sheet offers it while media are waiting.
// `current`: whether the account that asked is still the one signed in (the Solid Data page passes
// sameSession()); nothing is fetched, saved or said for the one before.
export const doExportZip = async (toast: Toast, current: () => boolean = () => true) => {
  const st = useStore.getState()
  const { exportBackupZip } = await import('../../lib/backup-media.ts')
  if (!current()) return
  const signedIn = !!(st.user && st.config?.media)
  let out
  try {
    out = await exportBackupZip(st.S, {
      fetchOne: signedIn ? (hash) => (current() ? fetchToStore(hash) : Promise.resolve(null)) : null,
    })
  } catch {
    if (current()) toast('Something went wrong')
    return
  }
  if (!current()) return
  const name = 'opengym-backup-' + todayISO() + '.zip'
  if (out.missing)
    toast(
      out.missing === 1 ? `${out.missing} file could not be included` : `${out.missing} files could not be included`,
    )

  const a = document.createElement('a')
  a.href = URL.createObjectURL(out.blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  if (!out.missing) toast('Backup exported')
}
