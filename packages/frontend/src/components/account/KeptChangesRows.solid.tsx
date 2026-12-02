/** @jsxImportSource @solidjs/web */
// The changes a forced sign-out kept on this device, waiting for their server and account
// (migration-plan.md, D1; was KeptChangesRows in ServerSync.tsx), so a device that went ahead anyway
// still says what it holds and for whom.
import { createEffect, createSignal, For, Show, untrack } from 'solid-js'
import { useStore, type KeptChange } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { DEMO } from '../../lib/demo.ts'
import { menuSheet } from '../sheets/MenuSheet.solid.tsx'
import { Row } from '../ui.solid.ts'
import { hostOf } from '../connection-core.ts'

// A copy kept for an account that may never come back here (its server lost it, or it was deleted)
// is saved as a backup file, to import into another profile with "Merge them in".
async function save(k: KeptChange) {
  const state = await useStore.getState().keptState(k.server, k.uid)
  if (!state) return
  const json = JSON.stringify(state, null, 2)
  const name =
    'opengym-kept-' +
    String(k.name || k.uid).replace(/[^\w-]+/g, '_') +
    '-' +
    new Date().toISOString().slice(0, 10) +
    '.json'
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  useUI.getState().toast('Backup exported')
}

export function KeptChangesRows() {
  const kept = useStore.select((s) => s.keptChanges)
  const rev = useStore.select((s) => s.keptRev)
  const uid = useStore.select((s) => s.user?.id ?? null)
  const [rows, setRows] = createSignal<KeptChange[]>([])
  // Asked again when the account changes and whenever the kept changes do — the ones handed back on
  // a sign-in go some moments after it.
  // (The store's keptChanges is one function for good: the key is the account and the revision.)
  createEffect(
    () => `${uid() ?? ''}|${rev()}`,
    () => {
      const read = untrack(kept)
      let gone = false
      if (typeof read === 'function')
        read()
          .then((r) => {
            if (!gone) setRows(r || [])
          })
          .catch(() => {})
      return () => {
        gone = true
      }
    },
  )
  const title = (k: KeptChange) => `Changes kept for ${k.name || k.uid}`
  return (
    <Show when={!DEMO}>
      <For each={rows()} keyed={(k) => (k.server || '') + '|' + k.uid}>
        {(k) => (
          <Row
            icon="history"
            iconTint="var(--orange)"
            title={title(k())}
            subtitle={
              (k().server ? hostOf(k().server ?? '') + ' · ' : '') +
              'Added back when this device connects as that account again.'
            }
            accessory="chevron"
            onClick={() =>
              menuSheet({
                title: title(k()),
                items: [{ icon: 'download', label: 'Save as a backup file', onClick: () => save(k()) }],
              })
            }
          />
        )}
      </For>
    </Show>
  )
}
