import { componentStyles } from './Settings.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Settings.styles.ts'
import { showsDashboard } from '../lib/trainer-api.ts'
import { recordHintsOn } from '../lib/set-records.ts'
import { setRecoveryHint } from '../lib/recovery-hint.ts'
import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react'
import { useNavigate, useParams, useLocation, Navigate } from '../router/hooks.tsx'
import { locationStateString } from '../router/location-state.ts'
import { useStore, DEF, hasData, type SignOutResult, type StoreState, type StoreUser, type SyncInfo } from '../store/useStore.ts'
import type { ProfileState } from '../store/useStore.ts'
import type {
  BenchSetting,
  EquipProfile,
  NudgeTone,
  Reminder,
  WeightUnit,
  WorkoutView,
} from '../lib/domain-types.ts'
import { errorInfo } from '../lib/error-info.ts'

import { workoutControls, type WorkoutControls } from '../lib/workout-controls.ts'
import { speedUnitOf } from '../lib/speed.ts'
import { formulaOf, FORMULA_NAMES } from '../lib/onerm.ts'
import { copyText } from '../lib/clipboard.ts'
import { useUI } from '../store/useUI.ts'
import { activeGym, gymLabel, switchGym } from '../lib/gym-inventory.ts'
import { startTour, TUTORIALS, TUTORIAL_COPY, tutorialDone } from '../lib/tour.ts'
import { ACCENTS, ACCENT_NAMES, todayISO, localTZ, weekStartOf, MONDAY, SUNDAY, fmtPlate } from '../lib/format.ts'
import { inventoryFor, ownsPlates } from '../lib/plates.ts'
import { BAR_TYPES, ownBarDefault } from '../lib/bar.ts'
import { dumbbellsOf, ownsNoDumbbells } from '../lib/dumbbells.ts'
import { activeProfile as activeEquipment, benchKindOf, withBench, profileEquipment, ACC_V } from '../lib/equipment.ts'
import { effortOf } from '../lib/history.ts'
import NewExDefaultsSheet, { newExLine } from '../components/NewExDefaultsSheet.tsx'
import { figureOf } from '../lib/exercises.ts'
import { unlock, chime, playOnSilentSupported, vibrateSupported, appleTouchDevice } from '../lib/sound.ts'
import { REST_SOUND_IDS, restSoundOf, type RestSoundId } from '../lib/rest-sounds.ts'
import {
  setSlot,
  slotChoice,
  slotSound,
  toneFor,
  kindChoice,
  setKindSound,
  soundsOf,
  REST_KINDS,
  type RestKind,
  type SoundSlot,
  type SoundSource,
} from '../lib/user-sounds.ts'
import OwnSounds from '../components/OwnSounds.tsx'
import { confirmBackupImport } from '../components/backup-restore.ts'
import { WebDavRow } from '../components/WebDavBackup.tsx'
import { StreakIconRows } from '../components/StreakIconPicker.tsx'
import { StreakRuleRow, StreakExcuseRow } from '../components/StreakRule.tsx'
import { PinnedBadges } from '../components/Streak.tsx'
import { DeloadRows } from '../components/DeloadCard.tsx'
import { deleteWorkoutsSheet } from '../components/DeleteWorkouts.tsx'
import { CheckinReminderRow } from '../components/CheckinReminder.tsx'
import { scheduleModeOf, chooseFixedWeek, chooseRotation } from '../lib/rotation.ts'
import { queueOf } from '../lib/queue.ts'
import { weekTargetOf } from '../lib/week-left.ts'
import { speak, speechSupported, voiceOpts } from '../lib/speech.ts'
import { STYLE_COPY, cueStyleOf } from '../lib/voice-styles.ts'
import VoiceSettings from '../components/VoiceSettings.tsx'
import { bandsSheet } from '../components/Bands.tsx'
import { bandsOf } from '../lib/bands.ts'
import { sampleCue } from '../lib/spoken-cues.ts'
import { muscleTargetsSheet } from '../components/WeeklySets.tsx'
import { aboutYouSheet } from '../components/StrengthLevel.tsx'
import { api, webauthnOK, passkeyRegister, passkeyError, IS_ANDROID } from '../lib/api.ts'
import { pushSupported, enablePush, disablePush, sendTestPush, syncPushSubscription } from '../lib/push.ts'
import { wakeLockSupported } from '../lib/wakelock.ts'
import { said } from '../lib/a11y-name.ts'
import { DEMO, REPO } from '../lib/demo.ts'

import { NUDGE_COPY, NUDGE_TONES, toneOf } from '../lib/nudge.ts'
import { referencedFiles } from '../lib/media-refs.ts'
import { mediaStore } from '../lib/media-store.ts'
import { syncMedia, fetchToStore } from '../lib/media-sync.ts'
import { getMediaStatus, subscribeMediaStatus, pendingRefCount, localOnlyRefCount } from '../lib/media-owed.ts'
import { fmtMB, MB } from '../lib/media-limits.ts'

import { CUSTOM, accentKey, adjustedIn, applyAccent, cleanHex, inkOn, isGrey } from '../lib/accent.ts'

import { coachAvailable } from '../lib/coach.ts'
import { REST_MAX, REST_PAUSE_MIN, REST_PAUSE_MAX, fmtRest, fmtDuration } from '../lib/duration.ts'
import {
  starterPlanSheet,
  confirmSheet,
  equipmentProfileSheet,
  plateInventorySheet,
  dumbbellInventorySheet,
  barDefaultsSheet,
  menuSheet,
} from '../sheets.tsx'
import Icon from '../components/Icon.tsx'
import { durationSheet } from '../components/DurationWheel.tsx'
import { showsConnection, showsLocalLine } from '../components/SyncBanner.tsx'

import { ServerSyncSection, KeptChangesRows, leaveServer, passkeySignIn } from '../components/ServerSync.tsx'
import { passwordOn, PasswordRow, openPasswordSignIn, openPasswordRegister } from '../components/PasswordAuth.tsx'
import { usePasskeys, PasskeysRow, DeviceLinkRow, openDeviceLinkRedeem } from '../components/Passkeys.tsx'
import { OidcRow } from '../components/OidcAccount.tsx'
import { DeleteAccountRow } from '../components/DeleteAccount.tsx'
import { warmupAutoOf } from '../lib/warmup-ramp.ts'
import { MACHINE_EQ, machinesSummary } from '../lib/machine-kinds.ts'
import { Section, Row, SelectRow, Switch, Segmented, Button, TextField, SearchField } from '../components/ui.tsx'

import { POLICIES_FOR, POLICY_NAME, POLICY_DESC, profileRule } from '../lib/progression.ts'
import { STEPS, profileStep, stepOverrides, applyStepToAll, fmtStepLabel } from '../lib/weight-step.ts'
import {
  PAGES,
  ROOT_GROUPS,
  pageVisible,
  onRoot,
  searchSettings,
  isPageId,
  pageOf,
  type PageId,
  type SettingsCtx,
  type SettingsHit,
} from './settings-pages.ts'
import type { LeaveKind } from '../components/ServerSync.tsx'

import { pathBefore, historyIndex } from '../lib/nav.ts'

import ConnectionsPage from './Connections.tsx'
import ApiTokensPage from './ApiTokens.tsx'
import MyTrainerPage from './MyTrainer.tsx'
import { libraryOn } from '../lib/shared-api.ts'
import ModulesPage from './Modules.tsx'
import { isOn, presetOf } from '../lib/modules.ts'
import { presetCopy } from '../lib/modules-copy.ts'
import { reportSheet } from '../components/ReportSheet.tsx'
import { csvExportSheet } from '../components/CsvExportSheet.tsx'

import { dailyModeOf, settleAll } from '../lib/weigh-ins.ts'

import { AvatarFace, AvatarSection } from '../components/Avatar.tsx'

import DisplayRows from '../components/DisplayRows.tsx'

/* Settings (v1.3.11). The root is one screen: an account card, a row per page under four headings
   (/settings/<page>), and a search over every row. Rare things live one level further down
   (Workout → Fine-tuning). The rows and their rules are the ones the single long page had; only
   where they sit changed. settings-pages.ts says which page holds what, and is what the search
   reads. `page` is the open page (null for the root), `find` a row a search hit asked for, which
   is scrolled to and flashed. */

// What was typed into the search, kept while you step into a hit and back out again: tied to
// the history entry it was typed on, so the browser's Back brings the
// results back, while Settings opened afresh from anywhere (the gear, a tab) starts at the root.
let lastQuery: { q: string; key: string | null } = { q: '', key: null }

// The route: /settings and /settings/<page>. An unknown page, or one this profile does not have,
// goes back to the root.
export function SettingsRoute() {
  const { page } = useParams()
  const loc = useLocation()
  // The modules (lib/modules.js): a page of a module that is off goes back to the root too.
  const modules = useStore((s) => s.S.modules)
  const trainers = useStore((s) => !!s.config?.trainers?.on)
  const apiTokens = useStore((s) => !!s.config?.api_tokens)
  const ctx: SettingsCtx = {
    user: useStore((s) => s.user),
    demo: DEMO,
    trainers,
    apiTokens,
    mod: (id) => isOn({ modules }, id),
  }
  const known = pageOf(page)
  if (page && (!known || !pageVisible(known.parent || page, ctx) || !pageVisible(page, ctx)))
    return <Navigate to="/settings" replace />
  return (
    <Settings
      key={page || 'root'}
      page={isPageId(page) ? page : null}
      find={locationStateString(loc, 'find') || null}
      via={locationStateString(loc, 'via') || null}
      entryKey={loc.key}
    />
  )
}

// The tutorials' rows in About & updates.
const TUTORIAL_ICON: Record<string, string> = { plan: 'calendar', custom: 'plusCircle', edit: 'pencil', backup: 'folder' }

// "Mon" / "Sun", for the Plan & schedule row's preview.
const shortWeekday = (day: number) => {
  try {
    return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(new Date(2024, 0, day === 0 ? 7 : 1))
  } catch {
    return day === 0 ? 'Sun' : 'Mon'
  }
}

// Running as an installed home-screen web app: no install tip then.
const standalone = () => {
  try {
    // iOS Safari's own flag for a home-screen app, beside the standard media query.
    const nav: Navigator & { standalone?: boolean } = window.navigator
    return !!(window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true)
  } catch {
    return false
  }
}

// Apple devices, the iPad included (it says Macintosh): the install tip's Safari wording. Read here
// rather than from lib/api.js, whose test mocks across the Settings suites only carry IS_ANDROID.
const APPLE_UA = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)

// The Workout row's preview of the layout.
const LAYOUT_LABEL: Record<WorkoutView, string> = { cards: 'Cards', list: 'List', compact: 'Compact', focus: 'Focus' }

export interface SettingsProps {
  /** The open page; null for the root. */
  page?: PageId | null
  /** A row a search hit asked for, scrolled to and flashed. */
  find?: string | null
  /** The row flashed instead when `find` does not turn up. */
  via?: string | null
  entryKey?: string | null
}
export default function Settings({ page = null, find = null, via = null, entryKey = null }: SettingsProps) {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  const user = useStore((s) => s.user)
  const sync = useStore((s) => s.sync)
  // Name-and-password sign-in, where the instance offers it (#118).
  const config = useStore((s) => s.config)
  const pwOn = passwordOn(config)
  // The server's community library (views/Community.jsx), where it has one and the module is on.
  const community = useStore((st) => libraryOn(st.config, st.user) && isOn(st.S, 'community'))
  // This profile's passkeys and the code for another device (#95). A change to them is read back
  // here and by the password row, whose "Remove" depends on there being a passkey.
  const passkeys = usePasskeys(!!user && !DEMO && page === 'account')
  const [credsV, setCredsV] = useState(0)
  const credsChanged = () => {
    void passkeys.load()
    setCredsV((v) => v + 1)
  }
  const {
    update,
    importConflict: _importConflict,
    importBackup: _importBackup,
    setUnit,
    resetEverything: resetAll,
    setUser,
    pullState,
    pushState,
    resetDemo,
  } = useStore()
  const toast = useUI((s) => s.toast)
  const fileRef = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const wakeOK = wakeLockSupported()
  // Per device (lib/orientation.js), so local state and not S.

  // The gym reminder's switch lives on its own page and on this device only (lib/gym-reminder.js).

  // A planner's own queue (no rotationId, or one that doesn't match the saved rotation here) is
  // not this app's to switch off or overwrite. The Scheduling row goes read-only for it.
  const liveQ = queueOf(S)
  const externalQ = !!liveQ && (!S.rotation || liveQ.rotationId !== S.rotation.id)

  // Two honest choices on a unit switch (issue #22): convert the numbers, or keep them and only
  // change the label — the old behaviour, still right for someone who logged in lb all along
  // under a kg label. Closing the sheet leaves the unit as it was.
  const switchUnit = (v: WeightUnit) => {
    if (v === S.unit) return
    menuSheet({
      title: `Convert to ${v}?`,
      subtitle: `Every stored weight (logged sets, working weights, routine targets, body weight, bar weights) is in ${S.unit}. Convert the numbers, or keep them and only change the label?`,
      items: [
        { icon: 'calculator', label: 'Convert the numbers', onClick: () => setUnit(v) },
        {
          icon: 'pencil',
          label: 'Keep the numbers, change the label',
          onClick: () => setUnit(v, { convert: false }),
        },
      ],
    })
  }

  // Fixed Week or Rotation. A live queue always wins (scheduleModeOf, lib/rotation.js) — a queue
  // written by a planner switches the app to Rotation on its own — but choosing Rotation with
  // nothing built yet has no queue to derive from, so S.scheduleMode is what keeps it selected
  // (and the weekday grid hidden, on both Home and Plan) until the first routine is added.
  // Fixed Week behaves as on Plan (views/Plan.jsx setMode), with the same words: with no loop
  // running there is nothing to lose and it switches at once; a running loop asks first.
  const setScheduleMode = (v: string) => {
    if (v === scheduleModeOf(S)) return
    if (v === 'week') {
      // A planner's own queue is never this app's to drop — this control is text-only while one
      // is live (below), but the guard stays here too rather than trust the render alone.
      if (!liveQ) {
        update((s) => {
          chooseFixedWeek(s)
        })
        return
      }
      confirmSheet({
        title: 'Back to a fixed week?',
        message: 'The loop stops. Your weekdays stay as they are, and the loop is saved for later.',
        confirmText: 'Use Fixed Week',
        onConfirm: () =>
          update((s) => {
            chooseFixedWeek(s)
          }),
      })
      return
    }
    // The same switch as Plan's "How you train" (lib/rotation.js). With nothing to start (no
    // saved sequence, or a malformed queue Plan has to sort out) the choice holds and you stay
    // here: the page then offers the way to Plan (below), so picking a value never leaves it.
    update((s) => {
      chooseRotation(s)
    })
  }

  // A search hit: scroll its row (or button) into view and flash it once. A row that shows only
  // once the page has heard back from the server (web push, the passkey list) is waited for a
  // moment; still missing, the hit's `via` row, if it names one, is flashed instead, with a word
  // on why.
  useEffect(() => {
    if (!find || !body.current) return
    const el = body.current
    const named = (label: string) =>
      [...el.querySelectorAll('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === label) ||
      [...el.querySelectorAll('.btn')].find((b) => (b.textContent ?? '').trim() === label)
    let tm: ReturnType<typeof setTimeout> | undefined
    const flash = (row: Element) => {
      row.classList.add('sp-flash')
      if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'center' })
      tm = setTimeout(() => row.classList.remove('sp-flash'), 1900)
    }
    const row = named(find)
    if (row) {
      flash(row)
      return () => clearTimeout(tm)
    }
    let done = false
    const mo: MutationObserver | null =
      typeof MutationObserver === 'function'
        ? new MutationObserver(() => {
            const r = named(find)
            if (r && !done) {
              done = true
              mo?.disconnect()
              clearTimeout(wait)
              flash(r)
            }
          })
        : null
    mo?.observe(el, { childList: true, subtree: true })
    const wait = setTimeout(() => {
      if (done) return
      done = true
      mo?.disconnect()
      const r = via && named(via)
      if (r) {
        flash(r)
        toast('Turn on push notifications first.')
      }
    }, 1500)
    return () => {
      done = true
      mo?.disconnect()
      clearTimeout(wait)
      clearTimeout(tm)
    }
  }, [find])

  // Reads the store at the moment of the tap: the sheet that asks before a sign-out offers it too,
  // and the copy it exports is the one that has not reached the server.
  const doExport = async () => {
    const json = JSON.stringify(useStore.getState().S, null, 2)
    const name = 'opengym-backup-' + todayISO() + '.json'
    const blob = new Blob([json], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    URL.revokeObjectURL(a.href)
    toast('Backup exported')
  }
  // "Export with photos & videos": the same JSON plus every file the state refers to, in a zip
  // (lib/backup-media.js). Signed in, a file this device never downloaded is fetched for it; one
  // nobody has is left out and counted. The sign-out sheet offers it while media are waiting.
  const doExportZip = async () => {
    const { exportBackupZip } = await import('../lib/backup-media.ts')
    const st = useStore.getState()
    const signedIn = !!(st.user && st.config?.media)
    let out
    try {
      out = await exportBackupZip(st.S, { fetchOne: signedIn ? fetchToStore : null })
    } catch {
      toast('Something went wrong')
      return
    }
    const name = 'opengym-backup-' + todayISO() + '.zip'
    if (out.missing)
      toast(
        out.missing === 1 ? `${out.missing} file could not be included` : `${out.missing} files could not be included`,
      )

    const a = document.createElement('a')
    a.href = URL.createObjectURL(out.blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
    if (!out.missing) toast('Backup exported')
  }
  // Import takes the JSON backup and the zip alike, told apart by their first bytes. A zip's
  // files go into the local store only once the import is confirmed, each checked against its
  // name first; the state's media refs and links pass the usual gates (lib/backup-media.js).
  const doImport = async (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0]
    if (!f) return
    ev.target.value = ''
    let read
    try {
      const { readBackupFile } = await import('../lib/backup-media.ts')
      read = await readBackupFile(f)
    } catch (e) {
      const { backupImportError } = await import('../lib/backup-media.ts')
      toast(backupImportError(e))
      return
    }
    await confirmBackupImport(read)
  }
  // Whether any custom exercise has a photo or video: the rows about them only show then.
  const hasMedia = referencedFiles(S).length > 0
  const registerHere = () =>
    useUI
      .getState()
      .openSheet((close) => (
        <RegisterInline close={close} setUser={setUser} pushState={pushState} pullState={pullState} toast={toast} />
      ))
  /* Sign out, Sign out everywhere. None of them wipes this device while the
     server is missing a change: the confirm no longer promises a sync it never checked, and when
     something is owed, a second sheet says how much and offers to try again, to export a backup,
     or to go ahead anyway with the changes kept on this device (components/ServerSync.jsx).
     Failing, it touches
     nothing local: still signed in here, and the toast says so. */
  const kept =
    'The changes your server has not seen are kept on this device, and added back when it connects as this account again.'
  // A workout running here is kept aside by the sign-out (useStore stashActive): the confirm says so.
  const running = () =>
    S.active ? ' ' + 'You have a workout running. It waits on this device until you’re back on this account.' : ''
  const leave = (kind: LeaveKind, after?: string) =>
    leaveServer(kind, {
      exportBackup: doExport,
      exportBackupZip: doExportZip,
      done: (r: SignOutResult) => {
        nav('/home')
        if (r.stashed) toast(kept)
        else if (after) toast(after)
      },
    })

  const signOutHere = () =>
    confirmSheet({
      title: 'Sign out?',
      message:
        'Your data is removed from this browser; your profile on the server keeps it. First it checks that the server has every change. If not, you choose what happens to them.' +
        running(),
      confirmText: 'Sign out',
      danger: true,
      onConfirm: () => leave('signout'),
    })
  const signOutEverywhere = () =>
    confirmSheet({
      title: 'Sign out everywhere?',
      message:
        'Signs this profile out on every device, including this one. Your passkeys keep working, so you can sign in with them again anytime.' +
        running(),
      confirmText: 'Sign out everywhere',
      danger: true,
      onConfirm: () => leave('everywhere', 'Signed out on all devices'),
    })
  // Signed in, the empty state is pushed to the profile like any other change, so the wipe
  // reaches the server and every device that syncs with it — the dialog has to say so. The Coach
  // keeps its data outside S, in a file per profile on the server, cleared on its own. A failed
  // call must not stop the reset.
  const resetEverything = () =>
    confirmSheet({
      title: 'Reset everything?',
      message: user
        ? 'Deletes your plan, workouts, body weight, photos and videos from your profile on this server and on every signed-in device. This cannot be undone.'
        : 'Deletes your plan, workouts, body weight, photos and videos on this device. This cannot be undone.',
      confirmText: 'Delete everything',
      danger: true,
      onConfirm: () => {
        if (user) api('/api/coach/forget', { method: 'POST', body: '{}' }).catch(() => {})
        void resetAll()
        nav('/home')
        toast('All data reset')
        clearMediaAfterReset(!!user).catch(() => {})
      },
    })

  /* ---------------- what the pages and the search need to know about this device ---------------- */
  const canVibrate = vibrateSupported()
  const ctx: SettingsCtx = {
    user,
    demo: DEMO,
    wakeOK,
    hasMedia,
    pwOn,
    webauthn: webauthnOK(),
    sound: !!S.sound,
    playOnSilent: playOnSilentSupported(),
    canVibrate,
    vibrate: S.vibrate !== false,
    recordHints: recordHintsOn(S),
    profiles: (S.equipProfiles || []).length > 0,
    pushOK: pushSupported(),
    reminderOn: !!S.reminder?.on,
    nudge: !!S.reminder?.nudge,
    synced: !!sync,
    installTip: !standalone(),
    androidWeb: IS_ANDROID,
    desktopWeb: !IS_ANDROID && !APPLE_UA,
    trainers: !!config?.trainers?.on,
    apiTokens: !!config?.api_tokens,
    library: libraryOn(config, user),
    rotation: scheduleModeOf(S) === 'rotation' && !externalQ,
    spokenCues: S.spokenCues === true,
    // Settings → Modules: which feature areas are on (pageVisible and the search ask it).
    mod: (id) => isOn(S, id),
  }
  const on = (id: string) => isOn(S, id)
  const mode = scheduleModeOf(S)
  const layout: WorkoutView =
    S.workoutView === 'list' || S.workoutView === 'compact' || S.workoutView === 'focus' ? S.workoutView : 'cards'
  const layoutLabel = LAYOUT_LABEL[layout]
  const activeProfile = (S.equipProfiles || []).find((p) => p.id === S.activeEquipId)
  const themeLabel = { dark: 'Dark', light: 'Light', system: 'System' }[S.theme || 'dark'] || 'Dark'
  // The value a root row shows, so most questions are answered without opening the page.
  const preview: Preview = {
    workout: () => (S.restSec > 0 ? `${fmtRest(S.restSec)} rest` : 'No rest timer') + ' · ' + layoutLabel,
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

  const open = (id: string) => {
    nav('/settings/' + id)
  }
  // Back the way you came when there is a way (the browser's back and this button
  // do the same); a page opened from a link with nothing behind it goes up to its parent.
  const back = () => {
    const parent = pageOf(page)?.parent
    const up = parent ? '/settings/' + parent : '/settings'
    if (historyIndex() > 0) nav(-1)
    else nav(up, { replace: true })
  }

  /* ---------------- the pages ---------------- */
  const restRow = (
    <Row
      icon="timer"
      iconTint="var(--orange)"
      title="Rest timer"
      value={fmtRest(S.restSec)}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: 'Rest timer',
          value: S.restSec,
          max: REST_MAX,
          off: 'Off',
          footer: 'Scroll to 0:00 to turn the rest timer off.',
          onDone: (v) =>
            update((s) => {
              s.restSec = v
            }),
        })
      }
    />
  )
  // Default for a rest-pause burst added live on a plain set. A planned exercise's own "Rest (s)"
  // (in its drop set / burst config) overrides it, the same way the main rest timer is the
  // fallback for an exercise without a rest of its own. On the wheel too, 5 s to 5 min: the
  // burst's rest is never 0 (lib/history.js keeps it at 5 s at least), so the wheel stops there.
  const restPauseRow = (
    <Row
      icon="bolt"
      iconTint="var(--orange)"
      title="Rest-pause rest"
      value={fmtDuration(S.restPauseSec || 15)}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: 'Rest-pause rest',
          value: S.restPauseSec || 15,
          min: REST_PAUSE_MIN,
          max: REST_PAUSE_MAX,
          footer: 'The short break between the bursts of a rest-pause set.',
          onDone: (v) =>
            update((s) => {
              s.restPauseSec = v
            }),
        })
      }
    />
  )

  // The rest between warm-up sets for every exercise without its own (Discord: seals' "separate
  // warm-up rest"). Absent is like the work sets, 0 no timer (lib/supersetFlow.js warmupRestSecFor).
  const warmAll = typeof S.warmupRestSec === 'number' ? S.warmupRestSec : null
  const setWarm = (v: number | null) =>
    update((s) => {
      if (v === null) delete s.warmupRestSec
      else s.warmupRestSec = v
    })
  const warmupRestRow = (
    <Row
      icon="timer"
      iconTint="var(--yellow)"
      title="Rest between warm-ups"
      accessory="chevron"
      subtitle="The last warm-up still gets the full rest before your first work set."
      value={warmAll === null ? 'Like the work sets' : warmAll > 0 ? fmtRest(warmAll) : 'No timer'}
      onClick={() =>
        menuSheet({
          title: 'Rest between warm-ups',
          items: [
            { icon: 'timer', label: 'Like the work sets', on: warmAll === null, onClick: () => setWarm(null) },
            { icon: 'pause', label: 'No timer', on: warmAll === 0, onClick: () => setWarm(0) },
            {
              icon: 'clock',
              label: 'Pick a time',
              on: warmAll !== null && warmAll > 0,
              onClick: () =>
                durationSheet({
                  title: 'Rest between warm-ups',
                  value: warmAll !== null && warmAll > 0 ? warmAll : 30,
                  max: REST_MAX,
                  off: 'No timer',
                  onDone: (v) => setWarm(v > 0 ? v : 0),
                }),
            },
          ],
        })
      }
    />
  )

  // The rest into the next exercise for every exercise without its own (D#487). Absent is like
  // the work sets, 0 no timer (lib/supersetFlow.js transitionRestFor).
  const nextAll = typeof S.nextRestSec === 'number' ? S.nextRestSec : null
  const setNext = (v: number | null) =>
    update((s) => {
      if (v === null) delete s.nextRestSec
      else s.nextRestSec = v
    })
  const nextRestRow = (
    <Row
      icon="timer"
      iconTint="var(--teal)"
      title="Rest before the next exercise"
      accessory="chevron"
      subtitle="After the last set of an exercise, while you walk to the next machine."
      value={nextAll === null ? 'Like the work sets' : nextAll > 0 ? fmtRest(nextAll) : 'No timer'}
      onClick={() =>
        menuSheet({
          title: 'Rest before the next exercise',
          items: [
            { icon: 'timer', label: 'Like the work sets', on: nextAll === null, onClick: () => setNext(null) },
            { icon: 'pause', label: 'No timer', on: nextAll === 0, onClick: () => setNext(0) },
            {
              icon: 'clock',
              label: 'Pick a time',
              on: nextAll !== null && nextAll > 0,
              onClick: () =>
                durationSheet({
                  title: 'Rest before the next exercise',
                  value: nextAll !== null && nextAll > 0 ? nextAll : 120,
                  max: REST_MAX,
                  off: 'No timer',
                  onDone: (v) => setNext(v > 0 ? v : 0),
                }),
            },
          ],
        })
      }
    />
  )

  const pages = {
    modules: () => <ModulesPage />,
    connections: () => <ConnectionsPage />,
    'api-tokens': () => <ApiTokensPage />,
    trainer: () => <MyTrainerPage />,
    voice: () => <VoiceSettings />,
    workout: () => (
      <>
        {/* Warm-ups that build themselves from the work weight (#156, lib/warmup-ramp.js). Off by
          default, so nothing changes until someone asks; an exercise can still pick Auto, its own
          rows or none in its settings, and one with its own number of ramp sets keeps them. */}
        {on('plates') && (
          <Section
            title="Warm-ups"
            footer="Built from your work weight and rounded to this gym’s plates and dumbbells. An exercise can pick its own in its settings."
          >
            <SelectRow
              icon="sunrise"
              iconTint="var(--orange)"
              title="Automatic warm-ups"
              value={warmupAutoOf(S)}
              onChange={(v) =>
                update((s) => {
                  s.warmupAuto = v
                })
              }
              options={[
                { value: 'off', label: 'Off', subtitle: 'Only the warm-ups you plan yourself.' },
                {
                  value: 'compounds',
                  label: 'Compound lifts',
                  subtitle: 'Squats, presses, rows and friends get a ramp. Curls and raises start cold.',
                },
                {
                  value: 'all',
                  label: 'Every loaded lift',
                  subtitle: 'Heavy lifts get more rungs, light ones one or none.',
                },
              ]}
            />
          </Section>
        )}
        <Section
          title="Rest"
          footer="Each exercise can have its own rest too. Set it in the exercise settings of a routine."
        >
          {restRow}
          {warmupRestRow}
          {nextRestRow}
          {restPauseRow}
        </Section>
        <Section title="Logging">
          {/* Two names for the same judgement, so the column asks in the scale you already think in.
            The (i) sits before the control: you read it on the way to the choice, not after it. */}
          {on('effort') && (
            <Row icon="gauge" iconTint="var(--purple)" title="Effort per set">
              <button className="helpbtn" aria-label="What are RIR and RPE?" onClick={effortHelpSheet}>
                <Icon name="info" />
              </button>
              <Segmented
                className="seg-inline"
                options={[
                  { value: 'none', label: 'Off' },
                  { value: 'rir', label: 'RIR' },
                  { value: 'rpe', label: 'RPE' },
                ]}
                value={effortOf(S)}
                onChange={(v) =>
                  update((s) => {
                    s.effort = v
                    delete s.showRir
                  })
                }
              />
            </Row>
          )}
          {/* The line under each exercise that the rows are held against (#173). Tapping the line in
            a workout switches it too; this is where the choice can be found without knowing that. */}
          <SelectRow
            icon="history"
            iconTint="var(--blue)"
            title="Shown under each exercise"
            value={S.logRef === 'best' ? 'best' : 'last'}
            onChange={(v) =>
              update((s) => {
                s.logRef = v
              })
            }
            options={[
              { value: 'last', label: 'Last time', subtitle: 'What you did the last time, in that routine.' },
              {
                value: 'best',
                label: 'Best set',
                subtitle: 'Your heaviest set of the exercise, from any workout.',
              },
            ]}
          />
          {/* Each finished set against the same set last time (#907, lib/set-trend.js), in the
            workout and in History. On unless switched off. */}
          <Row
            icon="arrowUp"
            iconTint="var(--green)"
            title="Compare sets with last time"
            subtitle="A small ↑, = or ↓ on each set you finish, in the workout and in History."
          >
            <Switch
              aria-label="Compare sets with last time"
              checked={S.setTrend !== false}
              onChange={(v) =>
                update((s) => {
                  s.setTrend = v
                })
              }
            />
          </Row>
          {/* Records on the set (lib/set-records.js): the trophy the moment a set beats a record, the
            same mark in History, and the quiet line before a set. All on unless switched off. */}
          <Row
            icon="trophy"
            iconTint="var(--yellow)"
            title="Record trophies"
            subtitle="A trophy and a buzz the moment a set beats a record, and the same mark in History."
          >
            <Switch
              aria-label="Record trophies"
              checked={S.liveRecords !== false}
              onChange={(v) =>
                update((s) => {
                  s.liveRecords = v
                })
              }
            />
          </Row>
          {S.liveRecords !== false && (
            <Row
              icon="bell"
              iconTint="var(--orange)"
              title="Cheer on a record"
              subtitle="Two happy notes after the tick, when sounds are on."
            >
              <Switch
                aria-label="Cheer on a record"
                checked={S.recordSound !== false}
                onChange={(v) =>
                  update((s) => {
                    s.recordSound = v
                  })
                }
              />
            </Row>
          )}
          <Row
            icon="target"
            iconTint="var(--blue)"
            title="How close to a record"
            subtitle="Under the next set: its share of your best e1RM and the reps a record needs."
          >
            <Switch
              aria-label="How close to a record"
              checked={S.recordHints !== false}
              onChange={(v) =>
                update((s) => {
                  s.recordHints = v
                })
              }
            />
          </Row>
          {/* QOL Q10: 2 × 8 instead of 3 × 10 for everything you add (lib/history.js newExDefaultsOf). */}
          <Row
            icon="plus"
            iconTint="var(--green)"
            title="New exercises start with"
            value={newExLine(S)}
            accessory="chevron"
            onClick={() => useUI.getState().openSheet((close) => <NewExDefaultsSheet close={close} />)}
          />
          {/* One exercise at a time (cards with Prev/Next), the whole session stacked as a
            scrollable list, or that list stripped to just names and set rows (compact). Legacy or
            unknown values read as cards. The workout's ⋯ menu can override it for one session. */}
          <Row icon="layout" iconTint="var(--blue)" title="Layout">
            <Segmented
              className="seg-inline"
              options={[
                { value: 'cards', label: 'Cards' },
                { value: 'list', label: 'List' },
                { value: 'compact', label: 'Compact' },
                { value: 'focus', label: 'Focus' },
              ]}
              value={layout}
              onChange={(v) =>
                update((s) => {
                  s.workoutView = v
                })
              }
            />
          </Row>
          {/* The saved side of the Layout menu's "Collapse completed exercises" (#241): on here, every
            session starts with it, and the menu still flips it for one session. Setting it here
            also drops a running session's own choice, so the switch does what it says right away. */}
          <Row
            icon="minimize"
            iconTint="var(--teal)"
            title="Collapse completed exercises"
            subtitle="In List and Compact, a finished exercise folds into one line."
          >
            <Switch
              aria-label="Collapse completed exercises"
              checked={!!S.collapseCompleted}
              onChange={(v) =>
                update((s) => {
                  s.collapseCompleted = v
                  if (s.active) delete s.active.collapseCompleted
                })
              }
            />
          </Row>
          {/* Its counterpart for Cards and Focus (#523): Prev, Next and the swipe jump over an
            exercise whose every set is done. */}
          <Row
            icon="skipForward"
            iconTint="var(--teal)"
            title="Skip completed exercises"
            subtitle="In Cards and Focus, Prev and Next hop over a finished exercise."
          >
            <Switch
              aria-label="Skip completed exercises"
              checked={S.skipCompleted === true}
              onChange={(v) =>
                update((s) => {
                  if (v) s.skipCompleted = true
                  else delete s.skipCompleted
                })
              }
            />
          </Row>
          {/* #1017: what a timed exercise already does (#532), for every exercise: once the rest
            after its last set runs out, the next exercise comes up without a tap. */}
          <Row
            icon="chevronRight"
            iconTint="var(--teal)"
            title="Next exercise when the rest ends"
            subtitle="In Cards and Focus, the next exercise comes up by itself once the rest after the last set runs out. Hands stay on the chalk."
          >
            <Switch
              aria-label="Next exercise when the rest ends"
              checked={S.autoNextExercise === true}
              onChange={(v) =>
                update((s) => {
                  if (v) s.autoNextExercise = true
                  else delete s.autoNextExercise
                })
              }
            />
          </Row>
        </Section>
        <Section title="Before and during">
          {/* #930: the Start button starts today's plan in one tap (the default), or asks which
            workout every time. A long press on it always asks. */}
          <Row
            icon="play"
            iconTint="var(--green)"
            title="Start button"
            subtitle="A long press on Start always lets you pick."
          >
            <Segmented
              className="seg-inline"
              options={[
                { value: 'today', label: 'Today’s plan' },
                { value: 'ask', label: 'Let me pick' },
              ]}
              value={S.startPick === 'ask' ? 'ask' : 'today'}
              onChange={(v) =>
                update((s) => {
                  if (v === 'ask') s.startPick = 'ask'
                  else delete s.startPick
                })
              }
            />
          </Row>
          {/* #976: a planned session opens on what it holds, with Start at its foot. */}
          <Row
            icon="list"
            iconTint="var(--blue)"
            title="Preview before starting"
            subtitle="See the exercises and weights first, then tap Start."
          >
            <Switch
              aria-label="Preview before starting"
              checked={S.previewStart === true}
              onChange={(v) =>
                update((s) => {
                  if (v) s.previewStart = true
                  else delete s.previewStart
                })
              }
            />
          </Row>
          {/* The quick weigh-in that opens on Start (sheets.tsx startFlow, issue #137); off skips
            straight to the session. Home and Stats still log weight by hand. */}
          {on('body') && (
            <Row
              icon="scale"
              iconTint="var(--green)"
              title="Weigh in before workouts"
              subtitle="Asks for your body weight when a workout starts. Off starts the session straight away."
            >
              <Switch
                checked={S.weighIn !== false}
                onChange={(v) =>
                  update((s) => {
                    s.weighIn = v
                  })
                }
              />
            </Row>
          )}
          {/* The daily-form check-in (v1.4.5, lib/daily-form.js): asked once on its own, then this. */}
          {on('health') && (
            <Row
              icon="moon"
              iconTint="var(--indigo)"
              title="Daily check-in"
              subtitle="Sleep, energy, soreness and stress in four taps before you train. On a rough day it offers to go lighter."
            >
              <Switch
                aria-label="Daily check-in"
                checked={S.dailyForm === true}
                onChange={(v) =>
                  update((s) => {
                    s.dailyForm = v
                  })
                }
              />
            </Row>
          )}
          <Row
            icon="phoneScreen"
            iconTint="var(--yellow)"
            title="Keep screen awake"
            subtitle={
              wakeOK
                ? 'The screen stays on while a workout is running, so you don’t have to unlock your phone between sets.'
                : 'Not supported in this browser.'
            }
          >
            <Switch
              checked={wakeOK && S.keepAwake !== false}
              disabled={!wakeOK}
              onChange={(v) =>
                update((s) => {
                  s.keepAwake = v
                })
              }
            />
          </Row>
          {/* 'full'/'mini' is also what the tap-toggle on the workout animation writes; 'off' hides
            workout media entirely (library, detail sheet and picker thumbs are unaffected).
            Legacy/unknown values read as 'full'. */}
          <Row icon="image" iconTint="var(--teal)" title="Exercise animations">
            <Segmented
              className="seg-inline"
              options={[
                { value: 'full', label: 'Full' },
                { value: 'mini', label: 'Small' },
                { value: 'off', label: 'Hidden' },
              ]}
              value={S.gifSize === 'mini' || S.gifSize === 'off' ? S.gifSize : 'full'}
              onChange={(v) =>
                update((s) => {
                  s.gifSize = v
                })
              }
            />
          </Row>
        </Section>
        <Section>
          <Row
            icon="wrench"
            iconTint="var(--grey)"
            title="Fine-tuning"
            subtitle="Buttons, timed sets"
            accessory="chevron"
            onClick={() => open('advanced')}
          />
        </Section>
      </>
    ),

    advanced: () => {
      // S.wc overlays DEF.wc, so a profile from before these switches existed reads as the lean default.
      const wc = workoutControls(S)
      const setWc = (k: keyof WorkoutControls, v: boolean) =>
        update((s) => {
          s.wc = { ...workoutControls(s), [k]: v }
        })
      return (
        <>
          <Section title="Sessions and timed sets">
            {/* The rule of every reps exercise whose routine sets none (lib/progression.js
              profileRule). Absent reads as linear, the way the app always behaved. A routine's or
              an exercise's own rule still wins. */}
            <SelectRow
              icon="chartLine"
              iconTint="var(--blue)"
              title="Default progression"
              value={profileRule(S)}
              onChange={(v) =>
                update((s) => {
                  s.progDefault = v
                })
              }
              options={POLICIES_FOR.reps.map((p) => ({
                value: p,
                label: POLICY_NAME[p],
                subtitle: POLICY_DESC[p],
              }))}
            />
            {/* A deload week every N weeks without a programme, and the suggestion (lib/deload-cycle.js). */}
            <DeloadRows />
            {/* Whose reps a planned session opens with (lib/session-start.js). The plan's by default:
              the routine is what you said you would do, and history and progression decide the
              weight. The other choice is the old behaviour, reps carried over from last time, and
              the weight too for an exercise with progression off. Absent (an older profile) reads
              as the plan. */}
            <SelectRow
              icon="clipboard"
              iconTint="var(--green)"
              title="Planned sessions start from"
              value={S.startFrom === 'last' ? 'last' : 'plan'}
              onChange={(v) =>
                update((s) => {
                  s.startFrom = v
                })
              }
              options={[
                {
                  value: 'plan',
                  label: 'Your plan',
                  subtitle: 'The routine’s sets and reps. Your history decides the weight.',
                },
                {
                  value: 'last',
                  label: 'Your last session',
                  subtitle:
                    'The reps you logged last time in that routine, carried over, and any warm-ups you set up yourself. With progression off, the weight too.',
                },
              ]}
            />
            {/* Where "last time" is read from (lib/history.js lastAcrossRoutines, #770): the routine's
              own last session by default (#216), so a heavy and a light day keep their numbers.
              'any' reads the exercise's newest session wherever it was. Absent reads as the routine. */}
            <SelectRow
              icon="history"
              iconTint="var(--indigo)"
              title="Last time means"
              value={S.lastFrom === 'any' ? 'any' : 'routine'}
              onChange={(v) =>
                update((s) => {
                  s.lastFrom = v
                })
              }
              options={[
                {
                  value: 'routine',
                  label: 'This routine',
                  subtitle:
                    'Your last session of the exercise in the same routine. Heavy day and light day stay apart.',
                },
                {
                  value: 'any',
                  label: 'Any workout',
                  subtitle: 'The last time you did the exercise, whichever routine it was in.',
                },
              ]}
            />
            <Row
              icon="stopwatch"
              iconTint="var(--orange)"
              title="Keep timing after target"
              subtitle="Timed sets continue up to 15 extra minutes. Tap Done to log the actual duration."
            >
              <Switch
                aria-label="Keep timing after target"
                checked={!!S.timedSetOvertime}
                onChange={(v) =>
                  update((s) => {
                    s.timedSetOvertime = v
                  })
                }
              />
            </Row>
            {/* Timed holds that run themselves (lib/auto-holds.js): rest over, 3-2-1, the hold, its
              rest, and round again. Off by default; an exercise can say otherwise in its settings. */}
            <Row
              icon="timer"
              iconTint="var(--teal)"
              title="Timed holds start by themselves"
              subtitle="When the rest ends: 3, 2, 1 and the hold starts. Pause, restart or stop it any time."
            >
              <Switch
                aria-label="Timed holds start by themselves"
                checked={S.autoHolds === true}
                onChange={(v) =>
                  update((s) => {
                    s.autoHolds = v
                  })
                }
              />
            </Row>
          </Section>
          {/* The lean workout screen keeps the sets and one "more" button per exercise; each switch
            brings one of the old always-visible button groups back for people who liked them. */}
          <Section
            title="Buttons on the workout screen"
            footer="Everything hidden here stays one tap away: the ⋯ button of an exercise and the number of a set."
          >
            <Row
              icon="plusCircle"
              iconTint="var(--green)"
              title="Weight and reps buttons"
              subtitle="Off: tap the number and type it"
            >
              <Switch checked={wc.steppers} onChange={(v) => setWc('steppers', v)} />
            </Row>
            <Row icon="bolt" iconTint="var(--orange)" title="Drop and burst shortcuts on every set">
              <Switch checked={wc.setShortcuts} onChange={(v) => setWc('setShortcuts', v)} />
            </Row>
            {/* Swipe actions (v1.3.11): not a button, but the same question of what a set row does. The
              one switch covers Plan's lists too; the stored key keeps its old name, swipeSets. */}
            <Row
              icon="swap"
              iconTint="var(--indigo)"
              title="Swipe actions"
              subtitle="Sets, routines and the loop: left removes, right copies"
            >
              <Switch aria-label="Swipe actions" checked={wc.swipeSets} onChange={(v) => setWc('swipeSets', v)} />
            </Row>
            {/* The chip row at the top of a workout (#323): not a button row, but the same question of
              what the workout screen shows. On by default, it is about one line tall. */}
            <Row
              icon="more"
              iconTint="var(--mint)"
              title="Exercise chips at the top"
              subtitle="A numbered dot per exercise, filled as you go. Tap one to jump there."
            >
              <Switch
                aria-label="Exercise chips at the top"
                checked={wc.exerciseChips}
                onChange={(v) => setWc('exerciseChips', v)}
              />
            </Row>
            {/* The live session's body (#670): at the end of the chip row, or in the header without it. */}
            <Row
              icon="figureStrength"
              iconTint="var(--orange)"
              title="Muscle map at the top"
              subtitle="A tiny body that lights up as you tick sets. Tap it for the details."
            >
              <Switch
                aria-label="Muscle map at the top"
                checked={wc.muscleMap}
                onChange={(v) => setWc('muscleMap', v)}
              />
            </Row>
            <Row icon="link" iconTint="var(--blue)" title="Superset buttons in the exercise header">
              <Switch checked={wc.pairButtons} onChange={(v) => setWc('pairButtons', v)} />
            </Row>
            <Row icon="swap" iconTint="var(--teal)" title="Move, swap and remove buttons below the exercise">
              <Switch checked={wc.exerciseButtons} onChange={(v) => setWc('exerciseButtons', v)} />
            </Row>
          </Section>
        </>
      )
    },

    alerts: () => {
      const iPhone = appleTouchDevice()
      return (
        <>
          <Section title="When a rest ends">
            <Row icon="speaker" iconTint="var(--pink)" title="Play a sound">
              {/* Turning the sound on is a tap: unlock the audio context now so a timer that ends
                before the next set check can already sound (iOS, #152). */}
              <Switch
                checked={!!S.sound}
                onChange={(v) => {
                  if (v) unlock(true)
                  update((s) => {
                    s.sound = v
                  })
                }}
              />
            </Row>
            {/* The chime that replaced the original three beeps (Discord: "too quiet under music")
              is not an improvement for everyone: louder is a cost with headphones or in a quiet
              room, and some want a sound that feels like theirs (#306). The chime by default; the
              sheet plays each one as you tap it (restSoundSheet). */}
            {S.sound && (
              <Row
                icon="speaker"
                iconTint="var(--pink)"
                title="Sound"
                value={slotSound(S, 'rest')?.name || REST_SOUND_LABEL[restSoundOf(S)]}
                accessory="chevron"
                onClick={restSoundSheet}
              />
            )}
            {/* iOS only (WebKit's audio-session API, iOS 17+): with it off the ring/silent switch
              mutes the timer. On, in Safari the phone treats the timer like a music player
              (exclusive, and the music app is not told it may resume), so it is a choice, off by
              default (lib/sound.ts setPlayOnSilent). */}
            {S.sound && playOnSilentSupported() && (
              <Row
                icon="speaker"
                iconTint="var(--orange)"
                title="Play even on silent"
                subtitle={
                  <>
                    Music playing on this phone stops during a workout and does not resume by itself.
                    <br />
                    iPhone only
                  </>
                }
              >
                <Switch
                  checked={!!S.soundOnSilent}
                  onChange={(v) =>
                    update((s) => {
                      s.soundOnSilent = v
                    })
                  }
                />
              </Row>
            )}
          </Section>
          {/* The buzz at the end of a rest or a hold and on a set tick, on its own switch like the
            sound (Discord, asierlama). iOS has no navigator.vibrate: the row stays, greyed out,
            and says so, instead of an iPhone user looking for a setting that is not there. */}
          <Section
            footer={
              !canVibrate && iPhone ? 'iPhone doesn’t let openGym vibrate. A sound or a flash does the job.' : null
            }
          >
            <Row
              icon="vibrate"
              iconTint="var(--indigo)"
              title="Vibrate"
              className={canVibrate ? '' : 'dis'}
              subtitle={canVibrate ? null : iPhone ? 'Not on iPhone' : 'Not supported in this browser.'}
            >
              <Switch
                checked={canVibrate && S.vibrate !== false}
                disabled={!canVibrate}
                onChange={(v) =>
                  update((s) => {
                    s.vibrate = v
                  })
                }
              />
            </Row>
            <Row icon="sun" iconTint="var(--yellow)" title="Flash the screen">
              <Switch
                checked={!!S.timerFlash}
                onChange={(v) =>
                  update((s) => {
                    s.timerFlash = v
                  })
                }
              />
            </Row>
          </Section>
          {/* Spoken cues (lib/spoken-cues.js): the next set as a rest starts, "10 seconds", "Rest is
            over" and the count of a hold, in the browser's voice. Off by default. */}
          {/* No group title: it only repeated the switch's own "Spoken cues" (1.4.5 features pass). */}
          <Section
            footer={
              speechSupported()
                ? 'Only while the app is on screen. Music turns down for a moment, it never stops.'
                : 'This browser can’t speak. Try another one.'
            }
          >
            <Row
              icon="chat"
              iconTint="var(--teal)"
              title="Spoken cues"
              className={speechSupported() ? '' : 'dis'}
              subtitle="Says your next set, “10 seconds” and “Rest is over”, and counts holds down."
            >
              <Switch
                aria-label="Spoken cues"
                checked={S.spokenCues === true}
                disabled={!speechSupported()}
                onChange={(v) => {
                  update((s) => {
                    s.spokenCues = v
                  })
                  if (v) void speak(sampleCue(S.unit), voiceOpts(S))
                }}
              />
            </Row>
            {/* Settings → Timer alerts → Voice (components/VoiceSettings.jsx, v1.4.5): the voice,
              speed and pitch, a style, and lines and clips of your own per moment. */}
            {S.spokenCues === true && (
              <Row
                icon="chat"
                iconTint="var(--teal)"
                title="Voice"
                value={STYLE_COPY[cueStyleOf(S)][0]}
                accessory="chevron"
                onClick={() => nav('/settings/voice')}
              />
            )}
          </Section>
        </>
      )
    },

    reminders: () => (
      <>
        <NotificationsCard S={S} update={update} toast={toast} />
      </>
    ),

    plan: () => (
      <>
        <Section>
          {/* Fixed Week (S.week) or Rotation (the live queue, lib/queue.js + lib/rotation.js).
            Derived from the queue, never stored. */}
          <Row icon="repeat" iconTint="var(--orange)" title="How you train">
            {externalQ ? (
              <span className="small dim">Rotation · Externally managed</span>
            ) : (
              <Segmented
                className="seg-inline"
                options={[
                  { value: 'week', label: 'Fixed Week' },
                  { value: 'rotation', label: 'Rotation' },
                ]}
                value={mode}
                onChange={setScheduleMode}
              />
            )}
          </Row>
          {/* Rotation chosen with no loop running yet: the loop is built on Plan. */}
          {mode === 'rotation' && !liveQ && (
            <Row
              icon="calendar"
              iconTint="var(--orange)"
              title="Build your loop in Plan"
              accessory="chevron"
              onClick={() => nav('/plan')}
            />
          )}
          {/* A loop has no week of its own: this is the count Home's "2 of 4 left this week" uses
            for it (#753, lib/week-left.js). Off says nothing. */}
          {mode === 'rotation' && !externalQ && (
            <SelectRow
              icon="target"
              iconTint="var(--green)"
              title="Workouts per week"
              value={weekTargetOf(S) || 0}
              onChange={(v) =>
                update((s) => {
                  s.weekTarget = v || null
                })
              }
              options={[
                { value: 0, label: 'Off', subtitle: 'No weekly countdown on Home.' },
                ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) })),
              ]}
            />
          )}
          {/* Monday or Sunday: the Plan list, the Home strip, the calendar grid and every "this
            week" total follow it. Stored as a getDay() index (see lib/format.js). */}
          <Row icon="calendar" iconTint="var(--orange)" title="Week starts on">
            <Segmented
              className="seg-inline"
              options={[
                { value: MONDAY, label: 'Monday' },
                { value: SUNDAY, label: 'Sunday' },
              ]}
              value={weekStartOf(S)}
              onChange={(v) =>
                update((s) => {
                  s.weekStart = v
                })
              }
            />
          </Row>
        </Section>
        <Section>
          {/* The target range of weekly sets for each main muscle (lib/muscle-targets.js). */}
          <Row
            icon="slider"
            iconTint="var(--teal)"
            title="Weekly sets per muscle"
            subtitle="The range each muscle aims for"
            accessory="chevron"
            onClick={muscleTargetsSheet}
          />
          <Row
            icon="clipboard"
            iconTint="var(--green)"
            title="Load starter plan"
            accessory="chevron"
            onClick={starterPlanSheet}
          />
        </Section>
      </>
    ),

    units: () => (
      <>
        <Section footer="Switching the unit offers to convert every stored weight.">
          <Row icon="scale" iconTint="var(--teal)" title="Weight unit">
            <Segmented
              className="seg-inline"
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
              value={S.unit}
              onChange={(v) => switchUnit(v)}
            />
          </Row>
          {/* Display only: one decimal reads fine for plate-loadable numbers, two for anyone whose
            per-side figure lands on .25 or .75, or who loads microplates (issue #139). Nothing is
            stored or rounded differently; lib/format.js fmtNum just prints what is already there. */}
          <Row icon="ruler" iconTint="var(--teal)" title="Weight decimals" subtitle="How precisely weights are shown.">
            <Segmented
              className="seg-inline"
              options={[
                { value: 1, label: '0.5' },
                { value: 2, label: '0.25' },
              ]}
              value={S.wdec === 2 ? 2 : 1}
              onChange={(v) =>
                update((s) => {
                  s.wdec = v
                })
              }
            />
          </Row>
          {/* One step for every exercise (lib/weight-step.js): Automatic is each lift's own default
            (2.5 kg, 5 for the legs). Kept per unit, like the plates. An exercise's own Step still
            wins; "Apply to all exercises" clears those after asking, naming how many change. */}
          <SelectRow
            icon="steps"
            iconTint="var(--teal)"
            title="Weight step"
            sheetTitle="Weight step"
            value={profileStep(S) ?? 0}
            onChange={(v) =>
              update((s) => {
                s.wstep = { ...(s.wstep || {}), [S.unit === 'lb' ? 'lb' : 'kg']: v > 0 ? v : 0 }
              })
            }
            options={[
              {
                value: 0,
                label: 'Automatic',
                subtitle: 'Each lift steps by its usual amount, a bigger one for legs.',
              },
              ...STEPS[S.unit === 'lb' ? 'lb' : 'kg'].map((v) => ({ value: v, label: fmtStepLabel(v, S.unit) })),
            ]}
          />
          {(() => {
            const step = profileStep(S)
            const n = step ? stepOverrides(S, step) : 0
            if (!n || !step) return null
            return (
              <Row
                icon="repeat"
                iconTint="var(--teal)"
                title="Apply to all exercises"
                subtitle={n === 1 ? `${n} exercise has a step of its own.` : `${n} exercises have a step of their own.`}
                accessory="chevron"
                onClick={() =>
                  confirmSheet({
                    title: `Use ${fmtStepLabel(step, S.unit)} for every exercise?`,
                    message:
                      n === 1
                        ? `${n} exercise in your routines changes to it. You can still give any of them its own step later.`
                        : `${n} exercises in your routines change to it. You can still give any of them its own step later.`,
                    confirmText: 'Apply to all',
                    onConfirm: () => {
                      update((s) => {
                        Object.assign(s, applyStepToAll(s))
                      })
                      toast(
                        n === 1
                          ? `${n} exercise now steps by ${fmtStepLabel(step, S.unit)}.`
                          : `${n} exercises now step by ${fmtStepLabel(step, S.unit)}.`,
                      )
                    },
                  })
                }
              />
            )
          })()}
          {/* Cardio speed (Discord "miles per hour"). Unlike the weight unit this converts nothing:
            speeds stay stored in km/h and only what is shown and typed follows it (lib/speed.js).
            Until chosen it follows the weight unit, so a profile in pounds already reads mph. */}
          <Row icon="figureRun" iconTint="var(--teal)" title="Speed unit">
            <Segmented
              className="seg-inline"
              options={[
                { value: 'kmh', label: 'km/h' },
                { value: 'mph', label: 'mph' },
              ]}
              value={speedUnitOf(S)}
              onChange={(v) =>
                update((s) => {
                  s.speedUnit = v
                })
              }
            />
          </Row>
          {/* Which formula turns a set into an estimated 1RM (Discord, #155): the exercise page,
            the 1RM chart and records all follow it. Formula names are people, not words. */}
          <SelectRow
            icon="chart"
            iconTint="var(--teal)"
            title="1RM formula"
            value={formulaOf(S)}
            onChange={(v) =>
              update((s) => {
                s.oneRmFormula = v
              })
            }
            options={[
              { value: 'epley', label: 'Epley', subtitle: 'The common one. A bit generous at higher reps.' },
              { value: 'brzycki', label: 'Brzycki', subtitle: 'More conservative above five reps.' },
              { value: 'lombardi', label: 'Lombardi', subtitle: 'Generous, especially at high reps.' },
              { value: 'oconner', label: FORMULA_NAMES.oconner, subtitle: 'The most conservative of the classics.' },
              { value: 'mayhew', label: 'Mayhew' },
              { value: 'wathan', label: 'Wathan' },
              { value: 'lander', label: 'Lander' },
              {
                value: 'weighted',
                label: 'Blend of all',
                subtitle: 'Averages seven formulas and reads your RIR when you log it.',
              },
            ]}
          />
          {/* Gross volume for people comparing with other apps (#719). Off is the app's own rule,
            work sets only; on, every screen that shows a volume counts done warm-ups too
            (lib/history.js sessionVolume). Records and progression never read warm-ups. */}
          <Row
            icon="sunrise"
            iconTint="var(--teal)"
            title="Count warm-ups in volume"
            subtitle="Handy when you compare with another app. Records ignore warm-ups either way."
          >
            <Switch
              aria-label="Count warm-ups in volume"
              checked={S.volumeWarmups === true}
              onChange={(v) =>
                update((s) => {
                  s.volumeWarmups = v
                })
              }
            />
          </Row>
          {/* #794: a pull-up session otherwise reads 0 kg. On, volume adds the nearest weigh-in times
            the lift's share (lib/bw-load.js); records and progression keep the logged load. */}
          <Row
            icon="scale"
            iconTint="var(--teal)"
            title="Count body weight in bodyweight lifts"
            subtitle="Pull-ups, dips and push-ups add your nearest weigh-in to their volume. Records stay as logged."
          >
            <Switch
              aria-label="Count body weight in bodyweight lifts"
              checked={S.volumeBodyweight === true}
              onChange={(v) =>
                update((s) => {
                  s.volumeBodyweight = v
                })
              }
            />
          </Row>
          {/* Sex and year of birth, read only by the strength levels (lib/strength-level.js). */}
          {on('strength') && (
            <Row
              icon="person"
              iconTint="var(--teal)"
              title="About you"
              subtitle="For your strength levels"
              accessory="chevron"
              onClick={aboutYouSheet}
            />
          )}
          {/* #859: a day can hold several weigh-ins. Which one is the day's number for the chart, the
            trend, the goal line, Wrapped and the Coach (lib/weigh-ins.js). Morning is the
            default: it is the weight worth comparing from one day to the next. */}
          {on('body') && (
            <SelectRow
              icon="scale"
              iconTint="var(--teal)"
              title="Daily weigh-in value"
              value={dailyModeOf(S)}
              onChange={(v) =>
                update((s) => {
                  s.bwDaily = v
                  settleAll(s, v)
                })
              }
              options={[
                { value: 'first', label: 'Morning (first)', subtitle: 'Before breakfast is the one to compare.' },
                { value: 'avg', label: 'Average', subtitle: 'Every weigh-in of the day counts the same.' },
                { value: 'last', label: 'Last', subtitle: 'The most recent one of the day.' },
              ]}
            />
          )}
        </Section>
      </>
    ),

    equipment: () => <EquipmentCard S={S} update={update} />,

    look: () => (
      <>
        <Section footer={DEMO || !user ? undefined : 'synced with your profile'}>
          <Row icon="moon" iconTint="var(--indigo)" title="Theme">
            <Segmented
              className="seg-inline"
              options={[
                { value: 'dark', icon: 'moon', label: 'Dark' },
                { value: 'light', icon: 'sun', label: 'Light' },
                { value: 'system', icon: 'gear', label: 'System' },
              ]}
              value={S.theme || 'dark'}
              onChange={(v) =>
                update((s) => {
                  s.theme = v
                })
              }
            />
          </Row>
          <div className="lrow" style={{ flexWrap: 'wrap', rowGap: 12, paddingBottom: 14 }}>
            <span className="lrow-i" style={{ '--tint': 'var(--purple)' }}>
              <Icon name="palette" />
            </span>
            <span className="lrow-m">
              <span className="lrow-t">Accent color</span>
            </span>
            <span className="lrow-v">{accentLabel(S)}</span>
            <AccentSwatches S={S} update={update} />
          </div>
          {/* The little pictures in the app (the streak flame, medals, and freezes):
            openGym's own icons by default, which follow the accent and the theme, or the system's
            emoji for those who like them (components/Glyph.tsx). Synced like the theme. */}
          <Row icon="sparkles" iconTint="var(--orange)" title="Icons" subtitle="The flame, the medals and friends.">
            <Segmented
              className="seg-inline"
              options={[
                { value: 'opengym', label: 'openGym' },
                { value: 'emoji', label: 'Emoji' },
              ]}
              value={S.icons === 'emoji' ? 'emoji' : 'opengym'}
              onChange={(v) =>
                update((s) => {
                  if (v === 'emoji') s.icons = 'emoji'
                  else delete s.icons
                })
              }
            />
          </Row>
          {/* Your own streak flame and freeze, over either choice above (components/StreakIconPicker.jsx). */}
          {on('motivation') && <StreakIconRows />}
          {/* How forgiving the streak is (components/StreakRule.jsx), from the moment it is saved. */}
          {on('motivation') && <StreakRuleRow />}
          {on('motivation') && <StreakExcuseRow />}
          {/* Sauna, ice bath, massage (lib/recovery-sessions.js): off, they leave the streak alone. */}
          {on('motivation') && (
            <Row
              icon="sparkles"
              iconTint="var(--teal)"
              title="Recovery counts for the streak"
              subtitle="A week with only a sauna or an ice bath keeps the streak going."
            >
              <Switch
                aria-label="Recovery counts for the streak"
                checked={S.recoveryStreak === true}
                onChange={(v) =>
                  update((s) => {
                    if (v) s.recoveryStreak = true
                    else delete s.recoveryStreak
                  })
                }
              />
            </Row>
          )}
          {/* Runs, rides, matches (lib/activities.js): off, they leave the streak alone. */}
          {on('motivation') && (
            <Row
              icon="figureRun"
              iconTint="var(--blue)"
              title="Sport counts for the streak"
              subtitle="A week with only a run or a padel match keeps the streak going."
            >
              <Switch
                aria-label="Sport counts for the streak"
                checked={S.activityStreak === true}
                onChange={(v) =>
                  update((s) => {
                    if (v) s.activityStreak = true
                    else delete s.activityStreak
                  })
                }
              />
            </Row>
          )}
          {/* Motion and text size (lib/display-prefs.ts): this device only, like the app icon. */}
          <DisplayRows />
          {/* How the muscle map is drawn. The exercise drawings follow it until they are set below. */}
          <Row icon="figureStrength" iconTint="var(--teal)" title="Body diagram">
            <Segmented
              className="seg-inline"
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
              value={S.body === 'female' ? 'female' : 'male'}
              onChange={(v) =>
                update((s) => {
                  s.body = v
                })
              }
            />
          </Row>
          {/* Which figure the exercise animations show where both exist (about 940 exercises; the
            rest are drawn once). Only the picture changes: the exercise and its id stay the same,
            so nothing logged is touched, on this device or any other. */}
          <Row
            icon="figureStrength"
            iconTint="var(--teal)"
            title="Exercise drawings"
            subtitle="Where an exercise is drawn on both figures. Your workouts stay exactly as they are."
          >
            <Segmented
              className="seg-inline"
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
              value={figureOf(S)}
              onChange={(v) =>
                update((s) => {
                  s.exFigure = v
                })
              }
            />
          </Row>
        </Section>
        <Section title="On Home">
          {/* The Home summary is optional; hiding it leaves weight logging, history and Stats intact. */}
          {on('body') && (
            <Row icon="scale" iconTint="var(--green)" title="Body weight" subtitle="Show the body weight card on Home.">
              <Switch
                checked={S.showWeightCard !== false}
                onChange={(v) =>
                  update((s) => {
                    s.showWeightCard = v
                  })
                }
              />
            </Row>
          )}
          {/* A small card when a muscle is still recovering or has been left out a while
            (lib/recovery-hint.js). One at a time, and it can be put away for the day. */}
          {on('health') && (
            <Row
              icon="figureStrength"
              iconTint="var(--green)"
              title="Recovery tips"
              subtitle="A small hint on Home about what has rested and what is still recovering."
            >
              <Switch
                aria-label="Recovery tips"
                checked={S.recoveryHint !== false}
                onChange={(v) =>
                  update((s) => {
                    setRecoveryHint(s, v)
                  })
                }
              />
            </Row>
          )}
          {/* Three goals a month on Home, sized to how you train (lib/challenges.js). Off: no card,
            no Stats progress; badges already earned stay on the shelf. */}
          {/* Monday's Your week and the 1st's Your month (lib/recap.js). On unless switched off. */}
          {on('motivation') && (
            <Row
              icon="chart"
              iconTint="var(--purple)"
              title="Week and month recap"
              subtitle="A small card when a new week or month starts: what the last one added up to."
            >
              <Switch
                aria-label="Week and month recap"
                checked={S.recap !== false}
                onChange={(v) =>
                  update((s) => {
                    s.recap = v
                  })
                }
              />
            </Row>
          )}
          {/* This week's sets for the muscle with the most room, under the streak (components/WeeklySets.tsx). */}
          <Row
            icon="figureStrength"
            iconTint="var(--teal)"
            title="Weekly sets on Home"
            subtitle="The muscle with the most room left this week, under your streak."
          >
            <Switch
              aria-label="Weekly sets on Home"
              checked={S.homeMuscleSets === true}
              onChange={(v) =>
                update((s) => {
                  s.homeMuscleSets = v
                })
              }
            />
          </Row>
          {on('motivation') && (
            <Row
              icon="target"
              iconTint="var(--orange)"
              title="Monthly challenges"
              subtitle="Three goals a month on Home, sized to how you train."
            >
              <Switch
                aria-label="Monthly challenges"
                checked={S.monthlyChallenges !== false}
                onChange={(v) =>
                  update((s) => {
                    s.monthlyChallenges = v
                  })
                }
              />
            </Row>
          )}
          {/* The bar at the top that says the app is offline, kept local, or not synced (#369, #330).
            Here and not under Server & sync. Switching it on
            also brings back the no-server line its × hid (#454). */}
          {!DEMO && (
            <Row
              icon="cloud"
              iconTint="var(--blue)"
              title="Show connection status"
              subtitle="Off: the bar at the top is hidden. A dot on Home still warns when syncing is stuck."
            >
              <Switch
                checked={S.connStatus !== false}
                onChange={(v) =>
                  update((s) => {
                    s.connStatus = v
                    if (v) s.connLocal = true
                  })
                }
              />
            </Row>
          )}
        </Section>
      </>
    ),

    data: () => (
      <>
        <Section title="Back up">
          <Row
            icon="share"
            iconTint="var(--blue)"
            title="Export backup (JSON)"
            subtitle={hasMedia ? 'Without photos and videos' : undefined}
            accessory="chevron"
            onClick={doExport}
            tour="data-export"
          />
          {hasMedia && (
            <Row
              icon="share"
              iconTint="var(--blue)"
              title={'Export with photos & videos (.zip)'}
              accessory="chevron"
              onClick={doExportZip}
            />
          )}
          <Row
            icon="note"
            iconTint="var(--green)"
            title="Performance report (PDF)"
            subtitle="Charts, totals and every workout of the last days or weeks."
            accessory="chevron"
            onClick={reportSheet}
          />
          {/* One row per set for spreadsheets (#647). */}
          <Row
            icon="share"
            iconTint="var(--green)"
            title="Export as spreadsheet (CSV)"
            subtitle="Workouts, body weight and measurements"
            accessory="chevron"
            onClick={csvExportSheet}
            tour="data-csv"
          />
          {/* A daily copy in a WebDAV folder of your own (#582). */}
          {!DEMO && <WebDavRow />}
        </Section>
        <Section title="Bring data in">
          <Row
            icon="download"
            iconTint="var(--teal)"
            title="Import backup"
            accessory="chevron"
            onClick={() => fileRef.current?.click()}
            tour="data-import"
          />
        </Section>
        {hasMedia && (
          <Section>
            <MediaRow />
          </Section>
        )}
        <Section>
          {/* The log only (components/DeleteWorkouts.jsx): routines, settings and body data stay. */}
          <Row
            icon="trash"
            iconTint="var(--orange)"
            title="Delete workouts only"
            subtitle="Routines, settings and body data stay."
            accessory="chevron"
            onClick={() => deleteWorkoutsSheet({ onBackup: doExport, signedIn: !!user })}
          />
          <Row icon="trash" iconTint="var(--red)" title="Reset everything" danger onClick={resetEverything} />
        </Section>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.zip,application/json,application/zip"
          style={{ display: 'none' }}
          onChange={doImport}
        />
      </>
    ),

    about: () => (
      <>
        <Section footer="The web app updates together with your server.">
          <Row icon="info" iconTint="var(--grey)" title="Version" value={'v' + __APP_VERSION__} />
        </Section>
        {/* Tutorials (components/Tour.jsx): the tour from the top, and the four short guided runs
          its closing card offers. Not over a running workout: the tour's practice session and the
          tutorials' copies would have to stand in for the real one. */}
        <Section title="Tutorials">
          <Row
            icon="lightbulb"
            iconTint="var(--yellow)"
            title="Show the tour again"
            subtitle="A one-minute walk around the app"
            accessory="chevron"
            onClick={() =>
              useStore.getState().S.active
                ? toast('Finish your workout first, then the tour is all yours.')
                : startTour()
            }
          />
          {TUTORIALS.map((f) => {
            const [title, sub] = TUTORIAL_COPY[f]()
            return (
              <Row
                key={f}
                icon={TUTORIAL_ICON[f]}
                iconTint="var(--yellow)"
                title={title}
                subtitle={sub}
                accessory="chevron"
                value={tutorialDone(f) ? 'Done' : null}
                onClick={() =>
                  useStore.getState().S.active
                    ? toast('Finish your workout first, then the tour is all yours.')
                    : startTour(null, f)
                }
              />
            )
          })}
        </Section>
        {/* Support: the project's own donation pages. Plain links, no pop-up asking for anything. */}
        <Section
          title="Support openGym"
          footer="openGym is free: no ads, no subscriptions, no tracking. A coffee keeps it that way."
        >
          <Row
            icon="heart"
            iconTint="var(--pink)"
            title="Buy me a coffee"
            subtitle="Buy Me a Coffee"
            accessory="chevron"
            onClick={() => window.open('https://buymeacoffee.com/duartesantos', '_blank', 'noopener')}
          />
          <Row
            icon="heart"
            iconTint="var(--blue)"
            title="Ko-fi"
            accessory="chevron"
            onClick={() => window.open('https://ko-fi.com/opengym', '_blank', 'noopener')}
          />
          <Row
            icon="heart"
            iconTint="var(--purple)"
            title="GitHub Sponsors"
            accessory="chevron"
            onClick={() => window.open('https://github.com/sponsors/DuarteSantos8', '_blank', 'noopener')}
          />
        </Section>
        {/* "Add to Home screen": not once it is installed. Safari's
          Share menu only on Apple (an iPad says Macintosh too); Windows and Linux get Chrome's
          install icon instead of an iPhone tip. */}
        {!standalone() && (
          <Section title="Tip">
            <Row
              icon="share"
              iconTint="var(--blue)"
              title={
                IS_ANDROID
                  ? 'In Chrome: ⋮ menu → Add to Home screen'
                  : APPLE_UA
                    ? 'In Safari: Share → Add to Home Screen'
                    : 'In Chrome or Edge: the install icon in the address bar'
              }
              subtitle={
                'to install openGym as a full-screen app.' +
                ' ' +
                (user
                  ? 'Your data syncs with your profile. Sign in anywhere and it’s there.'
                  : 'Guest data stays on this device, so export a backup now and then!')
              }
            />
          </Section>
        )}
        {/* The version, where the support template tells people to look for it. */}
        <div className="dim small sp-version">
          openGym v{__APP_VERSION__} · {'free & open source (AGPL v3)'}
          <br />
          <a href="https://github.com/DuarteSantos8/openGym" target="_blank" rel="noopener">
            <span>Source code</span>
          </a>
          <br />
          {/* Attribution the media licence asks for word for word (agreement §8c), so it is not translated.
            The spans keep each link's words above its neighbours' 44 px tap targets (index.css). */}
          Exercise media © Aliaksandr Makatserchyk,{' '}
          <a href="https://gymvisual.com/" target="_blank" rel="noopener">
            <span>Gym visual</span>
          </a>
          , gymvisual.com. Media licensed for use in openGym only; see{' '}
          <a href="https://github.com/DuarteSantos8/openGym/blob/main/NOTICE.md" target="_blank" rel="noopener">
            <span>NOTICE.md</span>
          </a>
        </div>
      </>
    ),

    account: () => (
      <>
        {/* The profile picture (lib/avatar.js): every mode but the demo, kept like any other photo. */}
        {!DEMO && <AvatarSection name={user?.name || null} signedIn={!!user} />}
        {/* The server: which one, which account, how that stands, "Sync now". The account rows
          follow in their own block. */}
        {user && !DEMO && <ServerSyncSection />}

        <Section title={DEMO ? 'Demo' : 'Account'} footer={null}>
          {DEMO ? (
            <>
              <Row
                icon="info"
                iconTint="var(--acc)"
                title="You’re in the demo"
                subtitle="Example data, stored only in this browser. Go wild and change anything you like."
              />
              <Row
                icon="reset"
                iconTint="var(--blue)"
                title="Reset demo data"
                accessory="chevron"
                onClick={() =>
                  confirmSheet({
                    title: 'Reset demo data?',
                    message: 'Puts the example plan, workouts and weigh-ins back the way they started.',
                    confirmText: 'Reset',
                    onConfirm: () => {
                      void resetDemo()
                      nav('/home')
                      toast('Demo data reset')
                    },
                  })
                }
              />
              <Row
                icon="rocket"
                iconTint="var(--indigo)"
                title="Self-host openGym"
                subtitle="Passkey sign-in, sync across your devices, your own data."
                accessory="chevron"
                onClick={() => window.open(REPO, '_blank', 'noopener')}
              />
            </>
          ) : user ? (
            <>
              {community && (
                <Row
                  icon="globe"
                  iconTint="var(--blue)"
                  title="Community"
                  subtitle="What people on this server shared"
                  accessory="chevron"
                  onClick={() => nav('/community')}
                />
              )}
              {user.admin && (
                <Row
                  icon="crown"
                  iconTint="var(--indigo)"
                  title="Admin dashboard"
                  accessory="chevron"
                  onClick={() => nav('/admin')}
                />
              )}
              {pageVisible('trainer', ctx) && (
                <Row
                  icon="personCircle"
                  iconTint="var(--acc)"
                  title={'Trainer & gym'}
                  subtitle="Who sees what of your training"
                  accessory="chevron"
                  onClick={() => nav('/settings/trainer')}
                />
              )}
              {pageVisible('trainer', ctx) && showsDashboard(config) && (
                <Row
                  icon="clipboard"
                  iconTint="var(--orange)"
                  title="Trainer dashboard"
                  subtitle="The people you train, and how they are doing"
                  accessory="chevron"
                  onClick={() => nav('/trainer')}
                />
              )}
              <PasskeysRow state={passkeys.st} changed={credsChanged} />
              <OidcRow state={passkeys.st} changed={credsChanged} />
              <DeviceLinkRow state={passkeys.st} />
              {pwOn && <PasswordRow version={credsV} />}
              <Row icon="signOut" iconTint="var(--red)" title="Sign out" danger onClick={signOutHere} />
              <Row
                icon="shield"
                iconTint="var(--red)"
                title="Sign out everywhere"
                subtitle="Ends this profile’s sessions on all your devices."
                danger
                onClick={signOutEverywhere}
              />
              <AccountIdRow id={user.id} />
            </>
          ) : webauthnOK() ? (
            <>
              <Row
                icon="plusCircle"
                iconTint="var(--acc)"
                title="Create passkey profile"
                subtitle="Keeps your data safe and separate per person."
                accessory="chevron"
                onClick={registerHere}
              />
              <Row
                icon="fingerprint"
                iconTint="var(--blue)"
                title="Sign in with passkey"
                accessory="chevron"
                onClick={passkeySignIn}
              />
              {/* The Login screen offers both of these; a guest who skipped it had no way to either from here. */}
              {pwOn && (
                <Row
                  icon="plusCircle"
                  iconTint="var(--orange)"
                  title="Create profile with a password"
                  accessory="chevron"
                  onClick={openPasswordRegister}
                />
              )}
              {pwOn && (
                <Row
                  icon="key"
                  iconTint="var(--orange)"
                  title="Sign in with password"
                  accessory="chevron"
                  onClick={() => openPasswordSignIn()}
                />
              )}
              <Row
                icon="qr"
                iconTint="var(--blue)"
                title="Use a code from your other device"
                accessory="chevron"
                onClick={openDeviceLinkRedeem}
              />
              <KeptChangesRows />
            </>
          ) : pwOn ? (
            <>
              {/* No passkeys in this browser (plain http on a LAN address, say): a password is the way in. */}
              <Row
                icon="plusCircle"
                iconTint="var(--acc)"
                title="Create new profile"
                subtitle="Keeps your data safe and separate per person."
                accessory="chevron"
                onClick={openPasswordRegister}
              />
              <Row
                icon="key"
                iconTint="var(--orange)"
                title="Sign in with password"
                accessory="chevron"
                onClick={() => openPasswordSignIn()}
              />
              <KeptChangesRows />
            </>
          ) : (
            <>
              <Row icon="lock" iconTint="var(--grey)" title="Passkeys not supported in this browser." />
              <KeptChangesRows />
            </>
          )}
        </Section>
        {/* Signed in: the account can be deleted from here. A guest has no account; "Reset
          everything" in Data & backup wipes this browser. */}
        {user && !DEMO && (
          <Section>
            <DeleteAccountRow
              exportBackup={doExport}
              exportBackupZip={doExportZip}
              hasMedia={hasMedia}
              done={() => nav('/home')}
            />
          </Section>
        )}
        {/* The connection banner already says this to a guest; the line is for when it is switched
          off, or its × hid it (#454). */}
        {!user && !DEMO && !(showsConnection(S) && showsLocalLine(S)) && (
          <p className="sect-f" style={{ marginTop: -18, marginBottom: 22 }}>
            Guest mode: your data lives only in this browser.
          </p>
        )}
      </>
    ),
  }

  /* ---------------- a page ---------------- */
  if (page && pages[page]) {
    const parent = PAGES[page].parent
    return (
      <div className="narrow" ref={body}>
        <div className={'sp-nav ' + stylex.props(styles.spNav).className}>
          {/* Named by what it says ("Settings", "Workout"), so a voice command for the visible
            word finds it; the chevron is hidden from assistive tech. */}
          <button
            className="sp-back"
            data-tour="sp-back"
            data-back={(historyIndex() > 0 ? pathBefore() : null) || (parent ? '/settings/' + parent : '/settings')}
            onClick={back}
          >
            <Icon name="chevronLeft" />
            <span>{parent ? PAGES[parent].title : 'Settings'}</span>
          </button>
          <h1 className={'sp-title ' + stylex.props(styles.spTitle).className}>{PAGES[page].title}</h1>
        </div>
        {pages[page]()}
      </div>
    )
  }

  /* ---------------- the root ---------------- */
  return (
    <SettingsRoot
      ctx={ctx}
      preview={preview}
      open={open}
      user={user}
      sync={sync}
      entryKey={entryKey}
      home={() => nav('/home')}
      go={(hit: SettingsHit) => {
        if (hit.route) {
          nav(hit.route)
          return
        }
        nav(
          '/settings/' + hit.page,
          hit.isPage ? undefined : { state: hit.via ? { find: hit.title, via: hit.via } : { find: hit.title } },
        )
      }}
    />
  )
}

/** The value a root row shows beside its title. */
type Preview = Partial<Record<PageId, () => string>>
interface SettingsRootProps {
  ctx: SettingsCtx
  preview: Preview
  open: (id: string) => void
  user: StoreUser | null
  sync: SyncInfo | null
  home: () => void
  go: (hit: SettingsHit) => void
  entryKey: string | null
}
function SettingsRoot({ ctx, preview, open, user, sync, home, go, entryKey }: SettingsRootProps) {
  // The router's key for this history entry, taken once. From the router rather than
  // window.history: drawn under an edge swipe back the page is the entry before the current one.
  const [key] = useState(() =>
    entryKey && entryKey !== 'default' && entryKey !== 'back-preview' ? entryKey : window.history.state?.key || null,
  )
  const [q, setQ] = useState(() => (key && lastQuery.key === key ? lastQuery.q : ''))
  const set = (v: string) => {
    lastQuery = { q: v, key }
    setQ(v)
  }
  const hits = q.trim() ? searchSettings(q, ctx) : null
  // The account card: who this is, and the one line that matters about it.
  const acct = DEMO
    ? { title: 'Demo', sub: 'Example data, only in this browser.' }
    : user
      ? {
          title: user.name || 'Account',
          sub: sync && sync.status && sync.status !== 'ok' ? 'Sync needs a look' : 'Account, devices and sync',
        }
      : { title: 'Guest', sub: 'Your data lives on this device. Sign in to sync.' }
  // The face: one's own picture (components/Avatar.jsx), else the name's first letter, else the icon.
  const faceName = user && !DEMO ? String(user.name || '').trim() || '?' : null
  const nav = useNavigate()
  // Only while the server offers the Coach (the flag every Coach screen reads): on a box without
  // it the admin dashboard has no Coach card to land on.
  const config = useStore((s) => s.config)
  const adminCoach = !DEMO && !!user?.admin && coachAvailable(config, user) && (!ctx.mod || ctx.mod('coach'))
  return (
    <div className="narrow">
      <div className={'sp-nav ' + stylex.props(styles.spNav).className}>
        <button className="sp-back" data-back="/home" onClick={home} aria-label="Home">
          <Icon name="chevronLeft" />
          <span>Home</span>
        </button>
      </div>
      <h1 className={'sp-root-title ' + stylex.props(styles.spRootTitle).className}>Settings</h1>
      <div className={'sp-search ' + stylex.props(styles.spSearch).className}>
        <SearchField
          value={q}
          onChange={(e) => set(e.target.value)}
          onClear={() => set('')}
          placeholder="Search…"
          aria-label="Search settings"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
        />
      </div>
      {hits ? (
        hits.length ? (
          <Section title={hits.length === 1 ? `${hits.length} result` : `${hits.length} results`}>
            {hits.slice(0, 40).map((h) => (
              <Row
                key={h.page + ':' + h.title}
                icon={h.icon}
                iconTint={h.tint}
                title={h.label}
                subtitle={h.trail}
                accessory="chevron"
                onClick={() => go(h)}
              />
            ))}
          </Section>
        ) : (
          <div className={'sp-empty ' + stylex.props(styles.spEmpty).className}>
            {`No setting matches “${q.trim()}”.`}
          </div>
        )
      ) : (
        <>
          <Section>
            <button className="lrow tap sp-acct" data-tour="settings-account" onClick={() => open('account')}>
              <AvatarFace name={faceName} />
              <span className="lrow-m">
                <span className="lrow-t">{acct.title}</span>
                <span className="lrow-s">{acct.sub}</span>
              </span>
              {/* Badges pinned to the profile (lib/levels.js), from Stats → Week streak → Level. */}
              {ctx.mod?.('motivation') && <PinnedBadges />}
              <Icon name="chevronRight" className="lrow-c" />
            </button>
          </Section>
          {ROOT_GROUPS.map((g) => ({ ...g, ids: g.ids.filter((id) => onRoot(id, ctx)) }))
            .filter((g) => g.ids.length)
            .map((g) => (
              <Section key={g.ids[0]} title={g.title}>
                {g.ids.map((id) => (
                  <Row
                    key={id}
                    icon={PAGES[id].icon}
                    iconTint={PAGES[id].tint}
                    title={PAGES[id].title}
                    value={preview[id]?.() || null}
                    accessory="chevron"
                    onClick={() => open(id)}
                    className="sp-root-row"
                    tour={'settings-' + id}
                  />
                ))}
                {/* The Coach is the server's, set up by an admin on the admin dashboard. Its admins get a
              row here, straight to that card; nobody else has anything to set. */}
                {g.title === 'Connections' && adminCoach && (
                  <Row
                    icon="sparkles"
                    iconTint="var(--green)"
                    title="AI Coach"
                    value="Admin"
                    accessory="chevron"
                    onClick={() => nav('/admin', { state: { section: 'coach' } })}
                    className="sp-root-row"
                  />
                )}
                {/* Claude, ChatGPT or Gemini on the plan people already pay for, with openGym as their
              connector (views/Assistants.jsx). Everywhere but the demo. */}
                {g.title === 'Connections' && !DEMO && (
                  <Row
                    icon="chat"
                    iconTint="var(--acc)"
                    title="Use your subscription"
                    accessory="chevron"
                    onClick={() => nav('/assistants')}
                    className="sp-root-row"
                  />
                )}
              </Section>
            ))}
          <div className="dim small sp-version">openGym v{__APP_VERSION__}</div>
        </>
      )}
    </div>
  )
}

// The whole point is that the two scales are one judgement counted from opposite ends, and a
// paragraph is a bad way to say that — the conversion table shows it in one look. Reading down
// a column is the answer to "what do I put here", so the numbers get their own aligned columns.
const EFFORT_ROWS = [
  ['0', '10', 'Nothing left, went to failure'],
  ['1', '9', 'One more rep in the tank'],
  ['2', '8', 'Two more reps'],
  ['3', '7', 'Three more reps'],
  ['4+', '≤6', 'Easy, warm-up territory'],
]
// RIR 2 / RPE 8: the row a working set usually lands on — the anchor the others are read
// against. Not where the stepper starts; + walks up from the bottom of the scale.
const EFFORT_TYPICAL = 2

// Settings → Sound (#306): every end-of-rest sound, each played as it is picked so you hear it
// before the next rest does. The sheet stays open for the next one; Done closes it. Stored as
// S.restSound, with S.classicChime kept for an app from before (lib/rest-sounds.js restSoundOf).
const REST_SOUND_LABEL: Record<string, string> = {
  chime: 'Chime (louder)',
  classic: 'Classic beeps',
  bell: 'Bell',
  beep: 'Beep-beep',
  whistle: 'Whistle',
  soft: 'Soft',
}
const REST_SOUND_HINT: Partial<Record<RestSoundId, string>> = {
  classic: 'The quieter three-beep sound from before 1.3.9, instead of the louder chime.',
  bell: 'Ding-dong. Rest is over, class is in.',
  beep: 'Your sports watch, calling you back.',
  whistle: 'Coach wants you back on the bar.',
  soft: 'Gentle, for headphones or a quiet room.',
}
export function pickRestSound(id: RestSoundId, slot: SoundSlot = 'rest') {
  unlock(true)
  useStore.getState().update((s) => {
    setSlot(s, slot, id)
  })
  chime(true, id)
}
// Two slots (v1.4.5): the end of a rest, and the end of a timed hold, which follows the rest until
// it is given a sound of its own. Each can be a built-in sound or one of your own (components/
// OwnSounds.tsx, lib/user-sounds.js).
export function RestSoundSheet({ close }: { close: () => void }) {
  const S = useStore((s) => s.S)
  const [slot, setSlotShown] = useState<SoundSlot>('rest')
  const cur = slotChoice(S, slot)
  const holdOwn = slot === 'hold' && S.holdSound != null && S.holdSound !== ''
  return (
    <>
      <h3>Sound</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Tap one to hear it.
      </div>
      <div style={{ marginBottom: 12 }}>
        <Segmented
          value={slot}
          onChange={setSlotShown}
          options={[
            { value: 'rest', label: 'End of a rest' },
            { value: 'hold', label: 'End of a hold' },
          ]}
        />
      </div>
      <Section>
        {slot === 'hold' && (
          <Row
            icon={!holdOwn ? 'speaker' : 'play'}
            iconTint="var(--pink)"
            title="Same as the rest"
            accessory={!holdOwn ? 'check' : 'none'}
            onClick={() => {
              useStore.getState().update((s) => {
                delete s.holdSound
              })
              unlock(true)
              chime(true, toneFor(useStore.getState().S, 'rest'))
            }}
          />
        )}
        {REST_SOUND_IDS.map((id) => {
          const on = id === cur && (slot === 'rest' || holdOwn)
          return (
            <Row
              key={id}
              icon={on ? 'speaker' : 'play'}
              iconTint="var(--pink)"
              title={REST_SOUND_LABEL[id]}
              subtitle={REST_SOUND_HINT[id] || null}
              accessory={on ? 'check' : 'none'}
              onClick={() => pickRestSound(id, slot)}
            />
          )
        })}
      </Section>
      <OwnSounds slot={slot} />
      {slot === 'rest' && <RestKindSounds S={S} />}
      <div style={{ height: 14 }} />
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </>
  )
}
const restSoundSheet = () => useUI.getState().openSheet((close) => <RestSoundSheet close={close} />)

// A sound for each kind of rest (#165, idea by @kurktchiev): the end of a rest says what comes
// next without a look. Each kind follows the rest's sound until it is given one of its own
// (lib/user-sounds.js kindChoice, S.restSoundByKind).
const REST_KIND_COPY: Record<RestKind, [title: string, hint: string]> = {
  warmup: ['After a warm-up set', 'The ramp is still going.'],
  work: ['Between working sets', 'Same exercise, next set.'],
  superset: ['Between superset rounds', 'Back to the top of the superset.'],
  exercise: ['Before the next exercise', 'Time to move on.'],
}
const soundName = (S: SoundSource, id: string) => {
  if (typeof id === 'string' && id.startsWith('u:')) return soundsOf(S).find((e) => 'u:' + e.id === id)?.name || 'Sound'
  return REST_SOUND_LABEL[id] || 'Chime (louder)'
}
const playChoice = (S: SoundSource, id: string) => {
  unlock(true)
  const own = typeof id === 'string' && id.startsWith('u:') ? soundsOf(S).find((e) => 'u:' + e.id === id) : null
  chime(true, own ? 'u:' + own.m.hash : id)
}
function RestKindSounds({ S }: { S: SoundSource }) {
  return (
    <Section
      title="A sound for each kind of rest"
      footer="Know from your pocket whether to stay put, go back to the top of the superset or move on."
    >
      {REST_KINDS.map((k) => {
        const own = kindChoice(S, k)
        return (
          <Row
            key={k}
            icon="bell"
            iconTint="var(--pink)"
            title={REST_KIND_COPY[k][0]}
            subtitle={own ? REST_KIND_COPY[k][1] : `Same as the rest (${soundName(S, slotChoice(S, 'rest'))})`}
            value={own ? soundName(S, own) : null}
            accessory="chevron"
            onClick={() => restKindSheet(k)}
          />
        )
      })}
    </Section>
  )
}
export function RestKindSheet({ kind, close }: { kind: RestKind; close: () => void }) {
  const S = useStore((s) => s.S)
  const own = kindChoice(S, kind)
  const rest = slotChoice(S, 'rest')
  const set = (v: string | null) => {
    useStore.getState().update((s) => {
      setKindSound(s, kind, v)
    })
    playChoice(useStore.getState().S, v == null ? rest : v)
  }
  return (
    <>
      <h3>{REST_KIND_COPY[kind][0]}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Tap one to hear it.
      </div>
      <Section>
        <Row
          icon={own ? 'play' : 'speaker'}
          iconTint="var(--pink)"
          title={`Same as the rest (${soundName(S, rest)})`}
          accessory={own ? 'none' : 'check'}
          onClick={() => set(null)}
        />
        {REST_SOUND_IDS.map((id) => (
          <Row
            key={id}
            icon={own === id ? 'speaker' : 'play'}
            iconTint="var(--pink)"
            title={REST_SOUND_LABEL[id]}
            accessory={own === id ? 'check' : 'none'}
            onClick={() => set(id)}
          />
        ))}
      </Section>
      {soundsOf(S).length > 0 && (
        <Section title="Your own sounds">
          {soundsOf(S).map((e) => (
            <Row
              key={e.id}
              icon={own === 'u:' + e.id ? 'speaker' : 'play'}
              iconTint="var(--pink)"
              title={e.name}
              accessory={own === 'u:' + e.id ? 'check' : 'none'}
              onClick={() => set('u:' + e.id)}
            />
          ))}
        </Section>
      )}
      <div style={{ height: 14 }} />
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </>
  )
}
const restKindSheet = (kind: RestKind) =>
  useUI.getState().openSheet((close) => <RestKindSheet kind={kind} close={close} />)

function effortHelpSheet() {
  useUI.getState().openSheet((_close) => (
    <>
      <h3>Effort per set</h3>
      <div className="muted small" style={{ lineHeight: 1.5 }}>
        How hard a set was, logged next to weight and reps. Two scales for the same judgement, counted from opposite
        ends.
      </div>
      <div className={'efftbl ' + stylex.props(componentStyles.efftbl).className}>
        <div className="r hd">
          <span className="n">RIR</span>
          <span className="n">RPE</span>
          <span className="f">How it felt</span>
        </div>
        {EFFORT_ROWS.map(([rir, rpe, feel], i) => (
          <div key={rir} className={'r' + (i === EFFORT_TYPICAL ? ' on' : '')}>
            <span className="n">{rir}</span>
            <span className="n">{rpe}</span>
            <span className="f">{feel}</span>
          </div>
        ))}
      </div>
      <div className="dim small" style={{ lineHeight: 1.5, display: 'grid', gap: 8 }}>
        <div>
          RIR counts the reps you left in the tank; RPE reads the same effort off a 10-point scale, so RPE ≈ 10 − RIR.
          Pick whichever you already think in.
        </div>
        <div>
          The highlighted row is where most working sets land. Sets you have already logged keep their own scale, and
          nothing else reads the value, so progression and estimated 1RM are unaffected.
        </div>
      </div>
      <div style={{ height: 8 }} />
    </>
  ))
}

/** What the cards under Settings take from the store. */
interface ProfileProps {
  S: ProfileState
  update: StoreState['update']
}
type ProfileToastProps = ProfileProps & { toast: (msg: string) => void }

function NotificationsCard({ S, update, toast }: ProfileToastProps) {
  return <PushCard S={S} update={update} toast={toast} />
}

// Your year in openGym (lib/wrapped.ts): one notification on Dec 1, on unless switched off here,
// sent by the server as a web push.
function WrappedNotifyRow({ S, update }: ProfileProps) {
  // Part of the Motivation module (Settings → Modules): with it off there is nothing to notify.
  if (!isOn(S, 'motivation')) return null
  const on = S.wrappedNotify !== false
  return (
    <Row
      icon="sparkles"
      iconTint="var(--acc)"
      title="Your year in openGym"
      subtitle="One notification on 1 December when your year is ready."
    >
      <Switch
        checked={on}
        onChange={() =>
          update((s) => {
            s.wrappedNotify = !on
          })
        }
        aria-label="Your year in openGym"
      />
    </Row>
  )
}

// The missed-workout nudge (lib/nudge.js): a switch and its tone, under the reminder they ride
// on — the server sends it with the same push.
function NudgeRows({ S, setReminder }: { S: ProfileState; setReminder: (patch: Partial<Reminder>) => void }) {
  const r = S.reminder || {}
  return (
    <>
      <Row icon="bell" iconTint="var(--red)" title="Nudge me when I skip a planned workout">
        <Switch
          checked={!!r.nudge}
          onChange={() => setReminder({ nudge: !r.nudge })}
          aria-label="Nudge me when I skip a planned workout"
        />
      </Row>
      {r.nudge && (
        <SelectRow
          icon="chat"
          iconTint="var(--blue)"
          title="Nudge tone"
          value={toneOf(r)}
          onChange={(v) => setReminder({ tone: v })}
          options={NUDGE_TONES.map((k) => ({ value: k, label: toneLabel(k), subtitle: NUDGE_COPY[k].title }))}
        />
      )}
    </>
  )
}
const toneLabel = (k: NudgeTone) => (k === 'guilt' ? 'Guilt trip' : k === 'drill' ? 'Drill sergeant' : 'Friendly')
const nudgeNote = (S: ProfileState) =>
  S.reminder?.nudge
    ? ' ' +
      'One nudge in the evening of a planned day with nothing logged, between 20:00 and 21:30. After 3 missed days in a row it goes quiet until your next workout.'
    : ''

function PushCard({ S, update, toast }: ProfileToastProps) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const supported = pushSupported()

  // "On" means the server holds this browser's subscription, not merely that the browser has
  // one: a row the instance dropped (dead send, rebuilt db.json) left the switch on with nothing
  // ever arriving. syncPushSubscription re-registers on the way; if the server cannot be asked
  // (offline), the browser's side is the best answer available. A server that refused this
  // browser's subscription, even a fresh one, has answered: the switch is off, with its reason.
  useEffect(() => {
    if (!supported) return
    let gone = false
    syncPushSubscription()
      .then((ok) => {
        if (!gone) setOn(ok)
      })
      .catch((e: unknown) => {
        if (e && typeof e === 'object' && 'refused' in e && e.refused) {
          if (!gone) {
            setOn(false)
            toast(errorInfo(e).message ?? '')
          }
          return
        }
        return navigator.serviceWorker.ready
          .then((reg) => reg.pushManager.getSubscription())
          .then((sub) => {
            if (!gone) setOn(!!sub)
          })
          .catch(() => {})
      })
    return () => {
      gone = true
    }
  }, [supported])

  const toggle = async (v: boolean) => {
    setBusy(true)
    try {
      if (!v) {
        await disablePush()
        setOn(false)
        toast('Notifications off')
      } else {
        await enablePush()
        setOn(true)
        toast('Notifications on')
      }
    } catch (e) {
      toast(errorInfo(e).message || 'Could not change notification settings')
    }
    setBusy(false)
  }
  const test = async () => {
    try {
      await sendTestPush()
      toast('Test sent! Should pop up any second')
    } catch (e) {
      toast(errorInfo(e).message || 'Test failed')
    }
  }

  if (!supported)
    return (
      <Section title="Notifications">
        <Row icon="bellSlash" iconTint="var(--grey)" title="Not supported in this browser." />
      </Section>
    )

  return (
    <>
      <Section
        title="Notifications"
        footer={
          on && S.reminder?.on
            ? "Only sent on days you have a routine planned and haven't logged a workout yet." +
              (S.reminder?.tz ? ' ' + `Timezone: ${S.reminder.tz} (auto-detected, updates if you travel).` : '') +
              nudgeNote(S)
            : null
        }
      >
        <Row
          icon="bell"
          iconTint="var(--red)"
          title="Push notifications"
          subtitle="Rest-timer alerts, even if openGym is closed."
        >
          <Switch checked={on} disabled={busy} onChange={toggle} />
        </Row>
        {on && (
          <Row icon="calendar" iconTint="var(--orange)" title="Workout day reminder">
            <Switch
              checked={!!S.reminder?.on}
              onChange={() =>
                update((s) => {
                  s.reminder = { ...(s.reminder || DEF.reminder), on: !s.reminder?.on, tz: localTZ() }
                })
              }
            />
          </Row>
        )}
        {on && S.reminder?.on && (
          <Row icon="clock" iconTint="var(--purple)" title="Reminder time">
            <input
              type="time"
              className="timef"
              value={S.reminder?.time || DEF.reminder.time}
              onChange={(e) =>
                update((s) => {
                  s.reminder = { ...(s.reminder || DEF.reminder), time: e.target.value, tz: localTZ() }
                })
              }
            />
          </Row>
        )}
        {on && S.reminder?.on && (
          <NudgeRows
            S={S}
            setReminder={(patch) =>
              update((s) => {
                s.reminder = { ...(s.reminder || DEF.reminder), ...patch, tz: localTZ() }
              })
            }
          />
        )}
        {on && <CheckinReminderRow />}
        {on && <WrappedNotifyRow S={S} update={update} />}
      </Section>
      {on && (
        <div style={{ marginTop: -12, marginBottom: 22 }}>
          <Button size="sm" icon="bell" onClick={test}>
            Send test notification
          </Button>
        </div>
      )}
    </>
  )
}

// Equipment profiles ("Home", "Gym", ...) — each an id/name/eq-list; the active one filters
// the Library, exercise picker, and flags routine entries that need something outside it
// (see lib/equipment.js). Purely local/synced state — no server changes needed.
// What the chosen accent is called: a preset's colour name, or the user's own.
function accentLabel(S: ProfileState) {
  const k = accentKey(S)
  return k === CUSTOM ? 'Your own color' : ACCENT_NAMES[k] || 'Green'
}

/**
 * The presets, then one swatch for a colour of the user's own (lib/accent.ts). With no colour
 * of their own yet it is a rainbow ring, and a tap opens the system colour picker straight away.
 * Once there is one it is filled with it: a tap picks it again (it is kept while a preset is
 * chosen), and a tap on it while it is the accent opens the picker to change it. The picker is
 * the native <input type="color"> laid over the swatch, so the tap that opens it is the user's
 * own, which mobile browsers want.
 */
// How long the colour picker has to rest before a colour is saved, when the browser sends no
// `change` at the end (it should, once the picker closes).
const OWN_COLOR_SETTLE_MS = 400

function AccentSwatches({ S, update }: ProfileProps) {
  const key = accentKey(S)
  const own = cleanHex(S.accentCustom)
  const onCustom = key === CUSTOM
  const pickPreset = (k: string) => {
    update((s) => {
      s.accent = k
    })
  }
  const pickOwn = (hex: string | null | undefined) => {
    const c = cleanHex(hex)
    if (!c || (onCustom && c === own)) return
    update((s) => {
      s.accent = CUSTOM
      s.accentCustom = c
    })
  }
  // The picker sends a colour for every step of a drag (React's onChange is the `input` event).
  // Those only repaint the page; the colour is saved and synced
  // once: on the picker's `change`, after it has rested a moment, or when Settings closes.
  const inputRef = useRef<HTMLInputElement>(null)
  const pending = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pickOwnRef = useRef(pickOwn)
  pickOwnRef.current = pickOwn
  const commit = () => {
    clearTimeout(timer.current)
    const c = pending.current
    pending.current = null
    if (c) pickOwnRef.current(c)
  }
  const preview = (hex: string) => {
    const c = cleanHex(hex)
    if (!c) return
    const de = document.documentElement
    applyAccent(de, c, de.dataset.theme ?? '')
    pending.current = c
    clearTimeout(timer.current)
    timer.current = setTimeout(commit, OWN_COLOR_SETTLE_MS)
  }
  const hasInput = !(own && !onCustom)
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    const onChange = () => {
      pending.current = cleanHex(el.value) || pending.current
      commit()
    }
    el.addEventListener('change', onChange)
    return () => el.removeEventListener('change', onChange)
  }, [hasInput]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => commit, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The input is not controlled (React would put the saved colour back after every drag step);
  // a colour changed elsewhere (sync, another tab) is put in by hand.
  useEffect(() => {
    if (!pending.current && inputRef.current) inputRef.current.value = own || '#a3e635'
  }, [own])
  const ownLabel = 'Your own color'
  const grey = own && isGrey(own)
  const notes =
    own && onCustom
      ? [
          adjustedIn(own, 'dark') &&
            (grey
              ? 'Greys show lighter in dark mode, so buttons don’t look switched off.'
              : 'A touch lighter in dark mode, so you can still read it.'),
          adjustedIn(own, 'light') &&
            (grey
              ? 'Greys show darker in light mode, so buttons don’t look switched off.'
              : 'A touch darker in light mode, so you can still read it.'),
        ].filter((n): n is string => !!n)
      : []
  return (
    <>
      <div className="swatches" style={{ flexBasis: '100%', paddingInlineStart: 41 }}>
        {Object.entries(ACCENTS).map(([k, c]) => (
          <button
            key={k}
            className={'swatch' + (key === k ? ' on' : '')}
            style={{ background: c }}
            onClick={() => pickPreset(k)}
            aria-label={ACCENT_NAMES[k] || k}
          />
        ))}
        {!hasInput ? (
          <button
            className="swatch swatch-own"
            style={{ background: own }}
            onClick={() => pickOwn(own)}
            aria-label={ownLabel}
          />
        ) : (
          <span
            className={'swatch swatch-own' + (own ? ' on' : ' unset')}
            style={own ? { background: own, color: inkOn(own) } : undefined}
          >
            {own ? <Icon name="pencil" /> : <Icon name="plus" />}
            <input
              ref={inputRef}
              type="color"
              className={'swatch-input ' + stylex.props(styles.swatchInput).className}
              defaultValue={own || '#a3e635'}
              onChange={(e) => preview(e.target.value)}
              aria-label={own ? 'Change your own color' : 'Pick your own color'}
            />
          </span>
        )}
      </div>
      {notes.map((n) => (
        <span key={n} className="lrow-s swatch-note" style={{ flexBasis: '100%', paddingInlineStart: 41 }}>
          {n}
        </span>
      ))}
    </>
  )
}

// "9 equipment types · 14 machines": what a profile has, in one line (the machines, #923, in their own words).
function profileLine(p: EquipProfile) {
  const types = (p.equipment || []).filter((e) => !MACHINE_EQ.includes(e)).length
  return `${types} equipment types` + ' · ' + machinesSummary(p)
}

function EquipmentCard({ S, update }: ProfileProps) {
  const toast = useUI((s) => s.toast)
  const profiles = S.equipProfiles || []
  const setBench = (kind: BenchSetting) =>
    update((s) => {
      const p = s.equipFilterOn ? (s.equipProfiles || []).find((x) => x.id === s.activeEquipId) : null
      if (p) {
        p.equipment = withBench(profileEquipment(p), kind)
        p.accV = ACC_V
      }
      // Kept as a value even when it is the default, so the change wins a sync like any setting.
      else s.bench = kind
    })
  // Each profile is a gym with its own plates, dumbbells, bars and stacks (#808, lib/gym-inventory.js);
  // the rows below edit the active one's, and switching here switches all of it.
  const gym = activeGym(S)
  const pickGym = (id: string) => {
    const g = profiles.find((p) => p.id === id)
    if (!g || id === S.activeEquipId) return
    update((s) => {
      switchGym(s, id)
    })
    toast(`Using ${gymLabel(g)} equipment`)
  }
  // Removing the active gym makes the next one active, with its own lists.
  const remove = (p: EquipProfile) =>
    confirmSheet({
      title: 'Delete profile?',
      message: `"${p.name}" and its equipment list will be removed.`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: () =>
        update((s) => {
          const rest = (s.equipProfiles || []).filter((x) => x.id !== p.id)
          if (s.activeEquipId === p.id && rest[0]) switchGym(s, rest[0].id)
          s.equipProfiles = (s.equipProfiles || []).filter((x) => x.id !== p.id)
          if (s.activeEquipId === p.id) s.activeEquipId = null
          if (s.invGym === p.id) delete s.invGym
        }),
    })
  // The plates you own, per unit (lib/plates.js) — what the set rows' plate lines load from.
  const plateSummary = ownsPlates(S)
    ? inventoryFor(S)
        .map((p) => fmtPlate(p.w) + '×' + p.n)
        .join(' · ') || 'None'
    : 'Standard set. Tap to count the pairs you own.'
  // The dumbbells you own, per unit (lib/dumbbells.js): what dumbbell lifts step and progress over.
  const bells = dumbbellsOf(S)
  const dumbbellSummary = ownsNoDumbbells(S)
    ? 'None, so dumbbell lifts stay hidden.'
    : bells.length
      ? bells.map(fmtPlate).join(' · ')
      : 'Any weight. Tap to list the ones you own.'
  // Your bars (lib/bar.js ownBarDefault): the types you set a weight for, in the profile unit.
  const unit = S.unit === 'lb' ? 'lb' : 'kg'
  const ownBars = BAR_TYPES.filter((eq) => ownBarDefault(S, eq) !== null)
  const barSummary = ownBars.length
    ? ownBars
        .map((eq) => {
          const n = eq
          return n.charAt(0).toLocaleUpperCase() + n.slice(1) + ' ' + fmtPlate(ownBarDefault(S, eq) ?? 0) + ' ' + unit
        })
        .join(' · ')
    : 'Standard bars. Tap if yours are lighter.'
  return (
    <>
      {profiles.length > 0 && (
        <Section
          title="Your gym"
          footer="Plates, dumbbells, bars and machine stacks are kept per gym. Switch gyms and all of it switches."
        >
          <SelectRow
            icon="house"
            iconTint="var(--blue)"
            title="Active gym"
            value={gym?.id || ''}
            onChange={pickGym}
            options={[
              ...(gym ? [] : [{ value: '', label: 'Pick a gym' }]),
              ...profiles.map((p) => ({ value: p.id, label: gymLabel(p) })),
            ]}
          />
        </Section>
      )}
      <Section
        title={gym ? `Equipment at ${gymLabel(gym)}` : 'Equipment'}
        footer="Filters the exercise library and picker, and flags routine exercises that need something you don’t have in the active profile."
      >
        <Row
          icon="plate"
          iconTint="var(--orange)"
          title="Plates"
          subtitle={plateSummary}
          accessory="chevron"
          onClick={() => plateInventorySheet()}
        />
        <Row
          icon="dumbbell"
          iconTint="var(--teal)"
          title="Dumbbells"
          subtitle={dumbbellSummary}
          accessory="chevron"
          onClick={() => dumbbellInventorySheet()}
        />
        <Row
          icon="barbell"
          iconTint="var(--blue)"
          title="Your bars"
          subtitle={barSummary}
          accessory="chevron"
          onClick={() => barDefaultsSheet()}
        />
        {/* Resistance bands (lib/bands.js, Reddit): your own, lightest first, picked per set. */}
        <Row
          icon="kettlebell"
          iconTint="var(--pink)"
          title="Resistance bands"
          accessory="chevron"
          onClick={() => bandsSheet()}
          subtitle={
            bandsOf(S).length
              ? bandsOf(S)
                  .map((b) => b.name)
                  .join(' · ')
              : 'None yet. Add yours to log a set by its colour.'
          }
        />
        {/* Flat or adjustable (1.4.5): incline and decline work needs a bench that tilts. With a
        profile filtering, it is that gym's bench; without one, a switch of its own like the
        dumbbells' (lib/equipment.js benchKindOf). */}
        <SelectRow
          icon="bench"
          iconTint="var(--purple)"
          title="Bench"
          sheetTitle="Bench"
          value={benchKindOf(S)}
          onChange={setBench}
          options={[
            { value: 'adjustable', label: 'Adjustable', subtitle: 'Flat, incline and decline. Everything goes.' },
            {
              value: 'flat',
              label: 'Flat only',
              subtitle: 'No incline or decline work in the library or the Coach’s picks.',
            },
            {
              value: 'none',
              label: 'No bench',
              subtitle: 'Bench work stays out of the library until you get one.',
            },
          ]}
        />
        {profiles.length > 0 && (
          <Row icon="kettlebell" iconTint="var(--acc)" title="Filter by equipment">
            <Switch
              checked={!!S.equipFilterOn}
              onChange={(v) =>
                update((s) => {
                  s.equipFilterOn = v
                })
              }
            />
          </Row>
        )}
        {profiles.map((p) => (
          <Row
            key={p.id}
            icon="house"
            iconTint="var(--teal)"
            title={p.name}
            subtitle={profileLine(p)}
            accessory="chevron"
            onClick={() => equipmentProfileSheet(p)}
          >
            <button
              className="iconbtn"
              aria-label={`Delete ${said(p.name)}`}
              onClick={(ev) => {
                ev.stopPropagation()
                remove(p)
              }}
            >
              <Icon name="trash" />
            </button>
          </Row>
        ))}
        <Row
          icon="plus"
          iconTint="var(--acc)"
          title="Add equipment profile"
          accessory="chevron"
          onClick={() => equipmentProfileSheet(null)}
        />
      </Section>
      {!profiles.length && (
        <p className="sect-f">
          Train in more than one place? Add a profile for each gym and each keeps its own plates, dumbbells and bars.
        </p>
      )}
    </>
  )
}

// The account's id, small and one tap to copy (#219). It is what an admin puts in ADMIN_UIDS,
// and the one thing that names an account beyond doubt when someone asks their admin for help:
// display names are free text and need not be unique. copyText also reaches the clipboard on a
// plain-http LAN address, where the Clipboard API is missing and password sign-in (#118) is the
// usual way in; where no copy works at all the id is still on screen to read out.
/* After "Reset everything": the photos and videos go too. Signed in, the empty state is pushed
   first and, once the server holds it, the server is asked to drop every file that state no
   longer refers to (POST /api/media/sweep) — asked before the push landed, it would still see the
   old state and keep everything, which is the safe side. Then this device keeps only the files a
   stash refers to: another account's changes kept here are not this reset's to delete. */
async function clearMediaAfterReset(signedIn: boolean) {
  const st = useStore.getState()
  if (signedIn && typeof st.pushState === 'function') {
    await st.pushState()
    const now = useStore.getState()
    if (now.sync?.status === 'ok' && now.config?.media)
      await api('/api/media/sweep', { method: 'POST', body: '{}' }).catch(() => {})
  }
  const keep = typeof st.stashedMediaHashes === 'function' ? await st.stashedMediaHashes() : new Set<string>()
  await mediaStore.retainOnly(keep)
}

/* Settings → Data → "Photos & videos": how much of the server's space they take and what is still
   waiting to go up; a tap sends what is waiting now, offers again what the server refused, and
   lets a device that showed a file as missing ask for it again. On a device without a server that
   stores media, it says they are kept here only. */
function MediaRow() {
  const S = useStore((s) => s.S)
  const user = useStore((s) => s.user)
  const config = useStore((s) => s.config)
  const status = useSyncExternalStore(subscribeMediaStatus, getMediaStatus)
  // Signed in, the files go to the server unless it has said it stores none. A config not known
  // yet — a start without a network; it is not kept between starts — is not that answer:
  // what is waiting is counted as waiting (and goes up once the server answers), not called
  // local-only as a guest's files are.
  const remote = !!user && (config == null || !!config.media)
  useEffect(() => {
    if (remote) syncMedia()
  }, [remote])
  // Set videos kept on this device (lib/set-videos.ts) are pending for good: not waiting, kept.
  const phoneOnly = remote ? localOnlyRefCount(S) : 0
  const pending = remote ? Math.max(0, pendingRefCount(S) - phoneOnly) : 0
  const u = status.usage
  const usage =
    remote && u && u.quotaBytes && u.quotaBytes > 0
      ? `${fmtMB((u.bytes || 0) / MB)} of ${fmtMB(Math.round(u.quotaBytes / MB))} MB used on your server`
      : null
  const sub = remote
    ? [
        usage,
        pending ? `${pending} waiting to upload` : null,
        phoneOnly ? `Set videos only on this device: ${phoneOnly}` : null,
      ]
        .filter(Boolean)
        .join(' · ') || undefined
    : 'Kept on this device only. Export with photos & videos keeps a copy.'
  return (
    <Row
      icon="image"
      iconTint="var(--teal)"
      title={'Photos & videos'}
      subtitle={sub}
      onClick={remote ? () => syncMedia({ force: true, retryRejected: true }) : undefined}
    />
  )
}

function AccountIdRow({ id }: { id: string | null | undefined }) {
  const toast = useUI((s) => s.toast)
  if (!id) return null
  const copy = async () => {
    if (await copyText(id)) toast('Account ID copied')
  }
  return (
    <Row
      icon="personCircle"
      iconTint="var(--grey)"
      title="Account ID"
      subtitle={<span className={'acct-id ' + stylex.props(styles.acctId).className}>{id}</span>}
      onClick={copy}
    />
  )
}

// The same registration as the sign-in screen's, reached from Settings instead. It asks for
// the invite code on the same terms: an invite-only instance rejects a registration without
// one, so a form that cannot collect it is a form that cannot succeed.
interface RegisterInlineProps {
  close: () => void
  setUser: StoreState['setUser']
  pushState: StoreState['pushState']
  pullState: StoreState['pullState']
  toast: (msg: string) => void
}
function RegisterInline({ close, setUser, pushState, pullState, toast }: RegisterInlineProps) {
  const nameRef = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  const [inviteOnly, setInviteOnly] = useState(false)
  useEffect(() => {
    api('/api/config')
      .then((c) => setInviteOnly(!!c.invite_only))
      .catch(() => {})
  }, [])
  const go = async () => {
    const n = (nameRef.current?.value || '').trim()
    if (!n) {
      toast('Enter a name')
      return
    }
    if (inviteOnly && !code.trim()) {
      toast('An invite code is required')
      return
    }
    try {
      const u = await passkeyRegister(n, code.trim())
      setUser(u)
      close()
      if (hasData(useStore.getState().S)) {
        await pushState()
        toast('Profile created, and your data moved into it')
      } else {
        await pullState()
        toast(`Welcome, ${u.name}`)
      }
    } catch (e) {
      const { name } = errorInfo(e)
      if (name !== 'NotAllowedError' && name !== 'AbortError') toast(passkeyError(e, 'Registration failed'))
    }
  }
  return (
    <>
      <h3>Create your profile</h3>
      <div className="muted small" style={{ marginBottom: 14 }}>
        Pick a name, then confirm with your device.
      </div>
      <TextField ref={nameRef} placeholder="Your name" maxLength={40} />
      {inviteOnly && (
        <>
          <div style={{ height: 10 }} />
          <input
            className="input"
            placeholder="Invite code"
            maxLength={40}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            style={{ letterSpacing: '.14em', fontWeight: 600, textAlign: 'center' }}
          />
          <div className="dim small" style={{ marginTop: 6 }}>
            This app is invite-only. Enter the code you were given.
          </div>
        </>
      )}
      <div style={{ height: 12 }} />
      <Button variant="primary" onClick={go}>
        Create passkey
      </Button>
    </>
  )
}
