import * as stylex from '@stylexjs/stylex'
import { styles } from './Settings.styles.ts'
import { recordHintsOn } from '../lib/set-records.ts'
import { useRef } from 'react'
import { useNavigate, useParams, useLocation, Navigate } from '../router/hooks.tsx'
import { locationStateString } from '../router/location-state.ts'
import { useStore, DEF } from '../store/useStore.ts'
import type { WorkoutView } from '../lib/domain-types.ts'
import { useUI } from '../store/useUI.ts'
import { weekStartOf, SUNDAY } from '../lib/format.ts'
import { activeProfile as activeEquipment } from '../lib/equipment.ts'
import { playOnSilentSupported, vibrateSupported } from '../lib/sound.ts'
import { scheduleModeOf } from '../lib/rotation.ts'
import { queueOf } from '../lib/queue.ts'
import VoiceSettings from '../components/VoiceSettings.tsx'
import { webauthnOK, IS_ANDROID } from '../lib/api.ts'
import { pushSupported } from '../lib/push.ts'
import { wakeLockSupported } from '../lib/wakelock.ts'
import { DEMO } from '../lib/demo.ts'
import { referencedFiles } from '../lib/media-refs.ts'
import { accentLabel } from '../lib/accent-label.ts'
import { fmtRest } from '../lib/duration.ts'
import Icon from '../components/Icon.tsx'
import { passwordOn } from '../components/PasswordAuth.tsx'
import {
  PAGES,
  pageVisible,
  isPageId,
  pageOf,
  type PageId,
  type SettingsCtx,
  type SettingsHit,
} from './settings-pages.ts'
import { pathBefore, historyIndex } from '../lib/nav.ts'
import { SolidIsland } from '../shell/SolidIsland.tsx'
import { SOLID_SETTINGS_PAGES } from './settings-solid-pages.solid.tsx'
import MyTrainerPage from './MyTrainer.tsx'
import { libraryOn } from '../lib/shared-api.ts'
import { isOn, presetOf } from '../lib/modules.ts'
import { presetCopy } from '../lib/modules-copy.ts'
import { SettingsRoot, type Preview } from './settings/SettingsRoot.tsx'
import { WorkoutPage } from './settings/WorkoutPage.tsx'
import { AdvancedPage } from './settings/AdvancedPage.tsx'
import { AlertsPage } from './settings/AlertsPage.tsx'
import { NotificationsCard } from './settings/NotificationsCard.tsx'
import { PlanPage } from './settings/PlanPage.tsx'
import { UnitsPage } from './settings/UnitsPage.tsx'
import { EquipmentCard } from './settings/EquipmentCard.tsx'
import { LookPage } from './settings/LookPage.tsx'
import { DataPage } from './settings/DataPage.tsx'
import { AboutPage } from './settings/AboutPage.tsx'
import { AccountPage } from './settings/AccountPage.tsx'
import * as backup from './settings/backup-actions.ts'
import { standalone, APPLE_UA } from './settings/device.ts'
import { useFindFlash } from './settings/useFindFlash.ts'

// Moved to views/settings/ (S6); named here still for the importers that know them from here.
export { pickRestSound, RestSoundSheet } from './settings/RestSoundSheet.tsx'
export { RestKindSheet } from './settings/RestKindSheet.tsx'

/* Settings (v1.3.11). The root is one screen: an account card, a row per page under four headings
   (/settings/<page>), and a search over every row. Rare things live one level further down
   (Workout → Fine-tuning). The rows and their rules are the ones the single long page had; only
   where they sit changed. settings-pages.ts says which page holds what, and is what the search
   reads. `page` is the open page (null for the root), `find` a row a search hit asked for, which
   is scrolled to and flashed. */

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
  const body = useRef<HTMLDivElement>(null)
  const wakeOK = wakeLockSupported()
  // Per device (lib/orientation.js), so local state and not S.

  // The gym reminder's switch lives on its own page and on this device only (lib/gym-reminder.js).

  // A planner's own queue (no rotationId, or one that doesn't match the saved rotation here) is
  // not this app's to switch off or overwrite. The Scheduling row goes read-only for it.
  const liveQ = queueOf(S)
  const externalQ = !!liveQ && (!S.rotation || liveQ.rotationId !== S.rotation.id)

  useFindFlash(body, find, via, toast)

  // Reads the store at the moment of the tap (settings/backup-actions.ts).
  const doExport = () => backup.doExport(toast)
  const doExportZip = () => backup.doExportZip(toast)
  // Whether any custom exercise has a photo or video: the rows about them only show then.
  const hasMedia = referencedFiles(S).length > 0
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

  /* ---------------- the pages (views/settings/) ---------------- */
  const pages = {
    // Solid pages (C5), drawn through a SolidIsland until Settings is Solid (D).
    modules: () => <SolidIsland view={SOLID_SETTINGS_PAGES.modules} />,
    connections: () => <SolidIsland view={SOLID_SETTINGS_PAGES.connections} />,
    'api-tokens': () => <SolidIsland view={SOLID_SETTINGS_PAGES['api-tokens']} />,
    trainer: () => <MyTrainerPage />,
    voice: () => <VoiceSettings />,
    workout: () => <WorkoutPage S={S} update={update} on={on} layout={layout} wakeOK={wakeOK} open={open} />,
    advanced: () => <AdvancedPage S={S} update={update} />,
    alerts: () => <AlertsPage S={S} update={update} canVibrate={canVibrate} nav={nav} />,
    reminders: () => (
      <>
        <NotificationsCard S={S} update={update} toast={toast} />
      </>
    ),
    plan: () => <PlanPage S={S} update={update} liveQ={liveQ} externalQ={externalQ} mode={mode} nav={nav} />,
    units: () => <UnitsPage S={S} update={update} setUnit={setUnit} toast={toast} on={on} />,
    equipment: () => <EquipmentCard S={S} update={update} />,
    look: () => <LookPage S={S} update={update} user={user} on={on} />,
    data: () => (
      <DataPage
        user={user}
        hasMedia={hasMedia}
        resetAll={resetAll}
        toast={toast}
        nav={nav}
        doExport={doExport}
        doExportZip={doExportZip}
      />
    ),
    about: () => <AboutPage user={user} toast={toast} />,
    account: () => (
      <AccountPage
        S={S}
        user={user}
        config={config}
        ctx={ctx}
        pwOn={pwOn}
        community={community}
        hasMedia={hasMedia}
        setUser={setUser}
        pullState={pullState}
        pushState={pushState}
        resetDemo={resetDemo}
        toast={toast}
        nav={nav}
        doExport={doExport}
        doExportZip={doExportZip}
      />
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
