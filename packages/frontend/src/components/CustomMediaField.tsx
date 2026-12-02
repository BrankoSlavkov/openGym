// The React workout's media picker. The exercise field itself is Solid.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { busyText, mediaPickerAvailability, pickMedia, watchMediaStorage } from './media-picker-core.ts'

export { mediaErrorText } from './media-picker-core.ts'

export function useMediaPicker() {
  const user = useStore((s) => s.user)
  const config = useStore((s) => s.config)
  const [busy, setBusy] = useState(false)
  const [shrinking, setShrinking] = useState<number | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [storable, setStorable] = useState(true)
  useEffect(() => watchMediaStorage(setStorable), [])
  return {
    pick: (file: Blob | null | undefined) => pickMedia(file, user, config, { setBusy, setWarning, setShrinking }),
    busy,
    busyLabel: busyText(shrinking),
    shrinking,
    warning,
    setWarning,
    storable,
    ...mediaPickerAvailability(user, config, storable, busy),
  }
}
