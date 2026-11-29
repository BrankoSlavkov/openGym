/** @jsxImportSource @solidjs/web */
import { createSignal } from 'solid-js'
import type { SharedItem } from '../../generated/models/index.ts'
import { importShared } from '../../data/community.solid.ts'
import { sharedError, sharedErrorFields } from '../../lib/shared-library.ts'
import { applyImport, importedRefs } from '../../lib/shared-items.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'

async function fetchRefs(res: unknown) {
  // The files are in your own folder on the server now; pull them onto this device too.
  try {
    const { fetchToStore } = await import('../../lib/media-sync.ts')
    await Promise.allSettled(importedRefs(res).flatMap((r) => (r.hash ? [fetchToStore(r.hash, { size: r.size })] : [])))
  } catch {
    /* the media sync fetches them on its own later */
  }
}

export function createTakeShared(item: () => SharedItem, onDone: (item: SharedItem) => void) {
  const [busy, setBusy] = createSignal(false)
  const take = async () => {
    if (busy()) return
    const first = item()
    const toast = useUI.getState().toast
    setBusy(true)
    try {
      const res = await importShared(first.id ?? '')
      let msg = ''
      useStore.getState().update((s) => {
        msg = applyImport(s, res)
      })
      if (first.type !== 'tip') void fetchRefs(res)
      toast(msg)
      onDone(first)
    } catch (e) {
      toast(sharedError(sharedErrorFields(e)))
    } finally {
      setBusy(false)
    }
  }
  return [busy, take] as const
}
