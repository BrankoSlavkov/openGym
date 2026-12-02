// Settings → Data & backup (Solid page): import, and the photos and videos after a reset. Both stop
// when the account changes on the way (data/session.solid.ts sameSession).
import { sameSession } from '../../data/session.solid.ts'
import { useStore } from '../../store/useStore.ts'
import { api } from '../../lib/api.ts'
import { mediaStore } from '../../lib/media-store.ts'
import { confirmBackupImport } from '../../components/backup-restore.ts'

type Toast = (msg: string) => void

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
