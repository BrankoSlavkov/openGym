/** @jsxImportSource @solidjs/web */
import PhotoCompare from '../../components/PhotoCompare.solid.tsx'
import { byDate, COMPARE_MAX } from '../../lib/photo-compare.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { useUI } from '../../store/useUI.ts'
import type { ProgressPhotoEntry } from './photo-gallery-model.ts'

/** Opens two to nine photos, oldest first whatever the order given. */
export function openProgressCompare(...list: (ProgressPhotoEntry | ProgressPhotoEntry[] | null | undefined)[]) {
  const photos = byDate(list.flat().filter((p): p is ProgressPhotoEntry => !!p)).slice(0, COMPARE_MAX)
  if (photos.length < 2) return
  openSolidSheet(
    (close) => <PhotoCompare photos={photos} close={close} toast={(message) => useUI.getState().toast(message)} />,
    { kind: 'viewer' },
  )
}
