// Settings → Data & backup, and the sign-out and delete-account sheets that offer a backup on the
// way out: export, import, and the photos and videos after a reset.
import { sameSession } from '../../data/session.solid.ts'
import { useStore } from '../../store/useStore.ts'
import { todayISO } from '../../lib/format.ts'
import { api } from '../../lib/api.ts'
import { mediaStore } from '../../lib/media-store.ts'
import { fetchToStore } from '../../lib/media-sync.ts'
import { confirmBackupImport } from '../../components/backup-restore.ts'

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
export const doExportZip = async (toast: Toast) => {
  const current = sameSession()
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
// Import takes the JSON backup and the zip alike, told apart by their first bytes. A zip's
// files go into the local store only once the import is confirmed, each checked against its
// name first; the state's media refs and links pass the usual gates (lib/backup-media.js).
export const doImport = async (input: HTMLInputElement, toast: Toast) => {
  const f = input.files?.[0]
  if (!f) return
  input.value = ''
  const current = sameSession()
  let read
  try {
    const { readBackupFile } = await import('../../lib/backup-media.ts')
    read = await readBackupFile(f)
  } catch (e) {
    const { backupImportError } = await import('../../lib/backup-media.ts')
    if (current()) toast(backupImportError(e))
    return
  }
  if (current()) await confirmBackupImport(read)
}

/* After "Reset everything": the photos and videos go too. Signed in, the empty state is pushed
   first and, once the server holds it, the server is asked to drop every file that state no
   longer refers to (POST /api/media/sweep) — asked before the push landed, it would still see the
   old state and keep everything, which is the safe side. Then this device keeps only the files a
   stash refers to: another account's changes kept here are not this reset's to delete. */
export async function clearMediaAfterReset(signedIn: boolean) {
  const current = sameSession()
  const st = useStore.getState()
  if (signedIn && typeof st.pushState === 'function') {
    await st.pushState()
    if (!current()) return
    const now = useStore.getState()
    if (now.sync?.status === 'ok' && now.config?.media)
      await api('/api/media/sweep', { method: 'POST', body: '{}' }).catch(() => {})
  }
  if (!current()) return
  const keep = typeof st.stashedMediaHashes === 'function' ? await st.stashedMediaHashes() : new Set<string>()
  if (current()) await mediaStore.retainOnly(keep)
}
