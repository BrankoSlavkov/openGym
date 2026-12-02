// What happens to a backup once it is read (Settings → Data & backup → Import backup, and Restore
// from WebDAV, #582): the server is asked first whether the profile has workouts the backup does
// not, and the person chooses to replace or to merge; with nothing at stake, one confirm. Kept in
// one place so both ways in ask the very same questions.
import { useStore, type ImportConflict } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { withSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { sameSession } from '../data/session.solid.ts'
import { syncMedia } from '../lib/media-sync.ts'
import { limitsFrom } from '../lib/media-limits.ts'
import type { ReadBackup } from '../lib/backup-media.ts'

/** `read`: what lib/backup-media.js readBackupFile answered. `onDone` after the import. */
export async function confirmBackupImport(read: ReadBackup, { onDone }: { onDone?: () => void } = {}) {
  const current = sameSession()
  const toast = (m: string) => useUI.getState().toast(m)
  const { importConflict, importBackup } = useStore.getState()
  const apply = async (mergeWith: ImportConflict | null) => {
    if (!current()) return
    if (read.files.length) {
      const { storeBackupMedia } = await import('../lib/backup-media.ts')
      if (!current()) return
      await storeBackupMedia(read.files, { limits: limitsFrom(useStore.getState().config) })
    }
    if (!current()) return
    importBackup(read.state, { mergeWith })
    // The photos it brought are pending here and maybe gone from the server (a reset): sent now,
    // not after the ten-minute dedupe of the run before the reset.
    if (read.files.length) void syncMedia({ force: true })
    toast('Backup imported')
    onDone?.()
  }
  // Signed in, the server is asked first: a workout logged since the backup was made, or on
  // another device meanwhile, would be deleted from the profile by the replace — said, with the
  // choice to merge those in instead (useStore importConflict / importBackup).
  const conflict = await importConflict(read.state)
  withSolidSheets(({ menuSheet, confirmSheet }) => {
    if (!current()) return
    if (conflict) {
      const n = conflict.workouts
      menuSheet({
        title: 'Import backup?',
        subtitle: conflict.device
          ? n === 1
            ? 'This device has 1 workout that is not in this backup. Replacing deletes it.'
            : `This device has ${n} workouts that are not in this backup. Replacing deletes them.`
          : n === 1
            ? 'The server has 1 workout that is not in this backup, logged since it was made or on another device. Replacing deletes it.'
            : `The server has ${n} workouts that are not in this backup, logged since it was made or on another device. Replacing deletes them.`,
        items: [
          { icon: 'trash', label: 'Replace anyway', danger: true, onClick: () => apply(null) },
          { icon: 'merge', label: 'Merge them in', onClick: () => apply(conflict) },
          { icon: 'xmark', label: 'Cancel', onClick: () => {} },
        ],
      })
      return
    }
    confirmSheet({
      title: 'Import backup?',
      message: 'This replaces all current data with the backup file.',
      confirmText: 'Import',
      danger: true,
      onConfirm: () => apply(null),
    })
  })
}
