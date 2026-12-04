/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, onSettled } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { busyText, mediaPickerAvailability, pickMedia, watchMediaStorage } from './media-picker-core.ts'

export function createMediaPicker() {
  const user = useStore.select((s) => s.user)
  const config = useStore.select((s) => s.config)
  const [busy, setBusy] = createSignal(false)
  const [shrinking, setShrinking] = createSignal<number | null>(null)
  const [warning, setWarning] = createSignal<string | null>(null)
  const [storable, setStorable] = createSignal(true)
  onSettled(() => watchMediaStorage(setStorable))
  const availability = createMemo(() => mediaPickerAvailability(user(), config(), storable(), busy()))
  return {
    pick: (file: Blob | null | undefined) => pickMedia(file, user(), config(), { setBusy, setWarning, setShrinking }),
    busy,
    busyLabel: createMemo(() => busyText(shrinking())),
    warning,
    setWarning,
    storable,
    note: () => availability().note,
    showAdd: () => availability().showAdd,
    canAdd: () => availability().canAdd,
  }
}
