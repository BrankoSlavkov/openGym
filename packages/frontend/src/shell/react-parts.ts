// The React components and React modules that Solid code still uses (migration-plan.md, S4/S8),
// drawn through <ReactIsland> or called. One list, so what is left to convert is in one place: a
// batch that converts one of these removes it here and imports the Solid version. Empty, and deleted, in F1.
export { WrappedLayer } from '../components/WrappedEntry.tsx'
export { ShellHooks } from './ShellHooks.tsx'
export { VIEWS, prefetchViews, pageWrap } from './react-views.tsx'
// Not components, but React modules the shell calls into.
export { startOrPreview, startPickerSheet } from '../components/StartSheets.tsx'
export { openDeviceLinkRedeem } from '../components/Passkeys.tsx'
export { signInAgain } from '../components/ServerSync.tsx'
export { bindUI } from '../components/ui.tsx'
export { exitWorkoutEdit } from '../sheets.tsx'
// Used by Solid screens (views/*.solid.tsx) until their own batches convert them.
export { customExSheet, workoutDetailSheet } from '../sheets.tsx'
// Used by the Solid Library and History (C2) until their own batches convert them.
export { laddersSheet } from '../components/Ladders.tsx' // E (Ladders)
export { reportSheet } from '../components/ReportSheet.tsx' // F-prep
export { recoverySheet } from '../components/RecoverySheet.tsx' // F-prep
export { activitySheet } from '../components/ActivitySheet.tsx' // F-prep
export { sessionBuilderSheet } from '../components/SessionBuilder.tsx'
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
export { starterPlanSheet } from '../sheets.tsx'
// Used by the Solid progress-photo gallery and camera until their own batches convert them.
export { CheckinReminderRow } from '../components/CheckinReminder.tsx'
export { CustomThumb, MediaView } from '../components/CustomMedia.tsx'
export { default as Heatmap } from '../components/Heatmap.tsx'
// Used by the Solid Journal and Measurements (C3) until their own batches convert them.
export const loadCheckinReminderRow = () =>
  import('../components/CheckinReminder.tsx').then((m) => m.CheckinReminderRow)
