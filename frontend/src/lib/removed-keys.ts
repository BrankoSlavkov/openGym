// localStorage keys of features this fork removed (the phone and watch apps, the health store,
// sister-app nutrition, translations). Nothing reads them any more; a browser that ran an older
// build may still hold them, one of them an openNutrition token. Cleared once at start.
export const REMOVED_KEYS: readonly string[] = [
  'gym_anim_v1',
  'gym_coach_announced',
  'gym_default_lang',
  'gym_forgotten_state_v1',
  'gym_forgotten_v1',
  'gym_garmin_link_v1',
  'gym_live_applied',
  'gym_live_off',
  'gym_onboard_perms_seen',
  'gym_orientation',
  'gym_phone_rests',
  'gym_reminder_v1',
  'gym_reopen_v1',
  'gym_rest_notif_asked',
  'gym_sister_nutrition_token',
  'gym_sister_nutrition_v1',
  'gym_watch_applied',
  'gym_watch_discarded',
  'gym_watch_heard',
  'gym_watch_rest',
  'gym_watch_status_v1',
  'gym_watch_v1',
  'gym_watch_wids',
  'gym_widget_applied',
]

/** Removes the keys above. Storage may be missing or blocked (private mode): then it does nothing. */
export function clearRemovedKeys(storage: Pick<Storage, 'removeItem'> | null = globalThis.localStorage ?? null): void {
  if (!storage) return
  for (const key of REMOVED_KEYS) {
    try {
      storage.removeItem(key)
    } catch {
      return
    }
  }
}
