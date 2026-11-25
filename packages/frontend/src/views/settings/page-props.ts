// What the Settings pages take from Settings (views/Settings.tsx), which reads the store once and
// hands it down.
import type { useNavigate } from '../../router/hooks.tsx'
import type { ProfileState, StoreState } from '../../store/useStore.ts'

/** What the cards under Settings take from the store. */
export interface ProfileProps {
  S: ProfileState
  update: StoreState['update']
}
export type ProfileToastProps = ProfileProps & { toast: (msg: string) => void }
/** Settings' navigate, passed down rather than read again. */
export type Nav = ReturnType<typeof useNavigate>
/** isOn for this profile's modules (lib/modules.ts). */
export type ModuleOn = (id: string) => boolean
