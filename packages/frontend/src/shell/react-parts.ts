// The React components and React modules that Solid code still uses (migration-plan.md, S4/S8),
// drawn through <ReactIsland> or called. One list, so what is left to convert is in one place: a
// batch that converts one of these removes it here and imports the Solid version. Empty, and deleted, in F1.
export { default as Login } from '../views/Login.tsx'
export { default as TabBar } from '../components/TabBar.tsx'
export { default as ScrollTopButton } from '../components/ScrollTopButton.tsx'
export { default as SyncBanner } from '../components/SyncBanner.tsx'
export { default as TimerFlash } from '../components/TimerFlash.tsx'
export { WrappedLayer } from '../components/WrappedEntry.tsx'
export { BrandMark } from '../components/BrandLogo.tsx'
export { ShellHooks } from './ShellHooks.tsx'
export { VIEWS, prefetchViews, pageWrap } from './react-views.tsx'
// Not components, but React modules the shell calls into.
export { startOrPreview, startPickerSheet } from '../components/StartSheets.tsx'
export { openDeviceLinkRedeem } from '../components/Passkeys.tsx'
export { bindUI } from '../components/ui.tsx'
export { exitWorkoutEdit } from '../sheets.tsx'
// Used by Solid screens (views/*.solid.tsx) until their own batches convert them.
export { default as MuscleExplorer } from '../components/MuscleExplorer.tsx'
export { exerciseDetailSheet, addToRoutineSheet } from '../sheets.tsx'
export { sessionBuilderSheet } from '../components/SessionBuilder.tsx'
// The exercise animation and thumbnail in the circuit player (CircuitPlayer.solid.tsx), until C2 converts Media.
export { default as Media, Thumb } from '../components/Media.tsx'
// Used by the Solid Home (views/Home.solid.tsx, C1) until their own batches convert them.
export { default as TrainerNotice } from '../components/TrainerNotice.tsx'
export { StreakFlame, StreakMeta, StreakParty } from '../components/Streak.tsx'
export { StreakRuleWelcome } from '../components/StreakRule.tsx'
export { default as LineChart } from '../components/LineChart.tsx'
export { default as MiniBodyMap } from '../components/MiniBodyMap.tsx'
export { WeeklySetsHomeLine } from '../components/WeeklySets.tsx'
export { RecapHomeCard } from '../components/Recap.tsx'
export { default as WeightRate } from '../components/WeightRate.tsx'
export { WrappedHomeCard } from '../components/WrappedEntry.tsx'
export { ChallengesCard } from '../components/Challenges.tsx'
export { bwSheet, goalSheet, dayOverrideSheet, calendarSheet, starterPlanSheet, weighInsSheet } from '../sheets.tsx'
export { connectionView } from '../components/ServerSync.tsx'
export { showsConnection, PENDING_GRACE_MS } from '../components/SyncBanner.tsx'
