/** @jsxImportSource @solidjs/web */
import { createSignal, onSettled } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { mediaStore } from '../../lib/media-store.ts'
import { pickMedia } from '../../components/media-picker-core.ts'

export function createProgressPhotoPicker() {
  const showAdd = useStore.select(({ config }) => !config || !!config.media)
  const [busy, setBusy] = createSignal(false)
  const [storable, setStorable] = createSignal(true)
  onSettled(() => {
    let alive = true
    void mediaStore.ready().then(
      () => {
        if (alive) setStorable(mediaStore.persistent)
      },
      () => {
        if (alive) setStorable(false)
      },
    )
    return () => {
      alive = false
    }
  })
  return {
    pick: (file: Blob) => {
      const { user, config } = useStore.getState()
      return pickMedia(file, user, config, { setBusy, setWarning: () => {}, setShrinking: () => {} })
    },
    busy,
    showAdd,
    canAdd: () => !busy() && storable() && showAdd(),
  }
}
