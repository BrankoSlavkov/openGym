// What the Settings root and its search need to know about this profile and this device, and the
// value each root row shows beside its title (migration-plan.md, D4; was in the React Settings.tsx).
// Plain functions over a store snapshot, so the Solid screen computes them in memos.
import { recordHintsOn } from '../../lib/set-records.ts'
import { DEF, type StoreState } from '../../store/useStore.ts'
import type { WorkoutView } from '../../lib/domain-types.ts'
import { weekStartOf, SUNDAY } from '../../lib/format.ts'
import { activeProfile as activeEquipment } from '../../lib/equipment.ts'
import { playOnSilentSupported, vibrateSupported } from '../../lib/sound.ts'
import { scheduleModeOf } from '../../lib/rotation.ts'
import { queueOf } from '../../lib/queue.ts'
import { webauthnOK, IS_ANDROID } from '../../lib/api.ts'
import { pushSupported } from '../../lib/push.ts'
import { wakeLockSupported } from '../../lib/wakelock.ts'
import { DEMO } from '../../lib/demo.ts'
import { referencedFiles } from '../../lib/media-refs.ts'
import { accentLabel } from '../../lib/accent-label.ts'
import { fmtRest } from '../../lib/duration.ts'
import { passwordOn } from '../../lib/password-on.ts'
import { libraryOn } from '../../lib/shared-library.ts'
import { isOn, presetOf } from '../../lib/modules.ts'
import { presetCopy } from '../../lib/modules-copy.ts'
import { standalone, APPLE_UA } from './device.ts'
import type { PageId, SettingsCtx } from '../settings-pages.ts'

type Snap = Pick<StoreState, 'S' | 'user' | 'sync' | 'config'>
type Profile = StoreState['S']

/** The value a root row shows beside its title. */
export type Preview = Partial<Record<PageId, () => string>>

/** What the route checks: whether a page of a module that is off, or one this account lacks, exists. */
export const routeCtx = (
  modules: Profile['modules'],
  user: StoreState['user'],
  config: StoreState['config'],
): SettingsCtx => ({
  user,
  demo: DEMO,
  trainers: !!config?.trainers?.on,
  apiTokens: !!config?.api_tokens,
  mod: (id) => isOn({ modules }, id),
})

/** Everything the root's rows and the search ask (pageVisible, a row's `when`). */
export function settingsCtx(s: Snap): SettingsCtx {
  const S = s.S
  // A planner's own queue (no rotationId, or one that doesn't match the saved rotation here) is
  // not this app's to switch off or overwrite. The Scheduling row goes read-only for it.
  const liveQ = queueOf(S)
  const externalQ = !!liveQ && (!S.rotation || liveQ.rotationId !== S.rotation.id)
  return {
    user: s.user,
    demo: DEMO,
    wakeOK: wakeLockSupported(),
    // Whether any custom exercise has a photo or video: the rows about them only show then.
    hasMedia: referencedFiles(S).length > 0,
    // Name-and-password sign-in, where the instance offers it (#118).
    pwOn: passwordOn(s.config),
    webauthn: webauthnOK(),
    sound: !!S.sound,
    playOnSilent: playOnSilentSupported(),
    canVibrate: vibrateSupported(),
    vibrate: S.vibrate !== false,
    recordHints: recordHintsOn(S),
    profiles: (S.equipProfiles || []).length > 0,
    pushOK: pushSupported(),
    reminderOn: !!S.reminder?.on,
    nudge: !!S.reminder?.nudge,
    synced: !!s.sync,
    installTip: !standalone(),
    androidWeb: IS_ANDROID,
    desktopWeb: !IS_ANDROID && !APPLE_UA,
    trainers: !!s.config?.trainers?.on,
    apiTokens: !!s.config?.api_tokens,
    library: libraryOn(s.config, s.user),
    rotation: scheduleModeOf(S) === 'rotation' && !externalQ,
    spokenCues: S.spokenCues === true,
    // Settings → Modules: which feature areas are on (pageVisible and the search ask it).
    mod: (id) => isOn(S, id),
  }
}

// "Mon" / "Sun", for the Plan & schedule row's preview.
const shortWeekday = (day: number) => {
  try {
    return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(new Date(2024, 0, day === 0 ? 7 : 1))
  } catch {
    return day === 0 ? 'Sun' : 'Mon'
  }
}

// The Workout row's preview of the layout.
const LAYOUT_LABEL: Record<WorkoutView, string> = { cards: 'Cards', list: 'List', compact: 'Compact', focus: 'Focus' }

/** The value each root row shows, so most questions are answered without opening the page. */
export function settingsPreview(S: Profile): Preview {
  const canVibrate = vibrateSupported()
  const mode = scheduleModeOf(S)
  const layout: WorkoutView =
    S.workoutView === 'list' || S.workoutView === 'compact' || S.workoutView === 'focus' ? S.workoutView : 'cards'
  const activeProfile = (S.equipProfiles || []).find((p) => p.id === S.activeEquipId)
  const themeLabel = { dark: 'Dark', light: 'Light', system: 'System' }[S.theme || 'dark'] || 'Dark'
  return {
    workout: () => (S.restSec > 0 ? `${fmtRest(S.restSec)} rest` : 'No rest timer') + ' · ' + LAYOUT_LABEL[layout],
    alerts: () =>
      [S.sound ? 'Sound' : null, canVibrate && S.vibrate !== false ? 'Vibrate' : null, S.timerFlash ? 'Flash' : null]
        .filter(Boolean)
        .join(' · ') || 'Silent',
    reminders: () => (S.reminder?.on ? S.reminder.time || DEF.reminder?.time || '' : 'Off'),
    plan: () =>
      (mode === 'rotation' ? 'Rotation' : 'Fixed Week') + ' · ' + shortWeekday(weekStartOf(S) === SUNDAY ? 0 : 1),
    units: () => (S.unit || 'kg') as string,
    equipment: () => (S.equipFilterOn && activeProfile ? activeProfile.name : activeEquipment(S)?.name || 'Everything'),
    look: () => themeLabel + ' · ' + accentLabel(S),
    modules: () => {
      const p = presetOf(S)
      return p === 'custom' ? 'Custom' : (presetCopy()[p][0] ?? '')
    },
    data: () => '',
    connections: () => '',
    about: () => 'v' + __APP_VERSION__,
  }
}
