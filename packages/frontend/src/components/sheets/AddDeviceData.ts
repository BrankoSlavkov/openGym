import type { LocalExtras } from '../../lib/sync-merge.ts'
import { confirmSheet } from './ConfirmSheet.solid.tsx'
import { addDeviceDataMessage, addDeviceSetupMessage } from './add-device-text.ts'

// Asked in the Solid confirm sheet (migration-plan.md, B1); the words are in add-device-text.ts.
export function askAddDeviceData(extras: LocalExtras): Promise<boolean> {
  const logged = extras.workouts || extras.bodyweight || extras.customEx
  return new Promise<boolean>((resolve) =>
    confirmSheet({
      title: logged ? "Add this device's workouts to your profile?" : "Add this device's plan to your profile?",
      message: logged
        ? addDeviceDataMessage(extras.workouts, extras.bodyweight)
        : addDeviceSetupMessage(extras.routines),
      confirmText: 'Add them',
      cancelText: 'Keep profile as is',
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
      locked: true,
    }),
  )
}
